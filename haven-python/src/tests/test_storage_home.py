"""用户目录与旧数据库迁移回归。所有路径和数据库都位于临时目录。"""

from __future__ import annotations

import io
import os
import sqlite3
import sys
import tempfile
import unittest
from contextlib import closing, redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import patch

from sqlalchemy import text

from haven.config import paths
from haven.config.settings import Settings
from haven.storage import database, migrate


def _values(path: Path) -> list[tuple[int]]:
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as connection:
        return connection.execute("SELECT value FROM sample").fetchall()


class StorageHomeTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.project = self.root / "project"
        self.legacy = self.project / ".data" / "haven.db"
        self.managed = self.project / ".mda" / "build" / ".data" / "haven.db"
        self.home = self.root / ".haven"
        self.target = self.home / "data" / "haven.db"
        self.backup = self.home / "backups" / "haven-legacy.db"
        self.enterContext(patch.dict(os.environ, {}, clear=True))
        self.enterContext(patch.object(Path, "home", return_value=self.root))
        self.enterContext(patch.object(paths, "source_root", return_value=self.project))
        self.enterContext(patch.object(database, "get_settings", side_effect=Settings))

    def legacy_connection(self, path: Path) -> sqlite3.Connection:
        path.parent.mkdir(parents=True)
        connection = self.enterContext(closing(sqlite3.connect(path)))
        connection.execute("PRAGMA journal_mode=WAL")
        connection.execute("CREATE TABLE sample (value INTEGER)")
        connection.execute("INSERT INTO sample VALUES (1)")
        connection.commit()
        return connection

    async def test_lazy_init_migrates_committed_wal_and_creates_tables(self):
        connection = self.legacy_connection(self.legacy)
        connection.execute("INSERT INTO sample VALUES (2)")  # 尚未提交，不能进入快照。
        self.assertFalse(self.home.exists())
        self.enterContext(patch.object(database, "_engine", None))
        self.enterContext(patch.object(database, "_session_factory", None))
        self.enterContext(patch.object(database, "_init_done", False))
        await database.ensure_initialized()
        engine = database._engine
        assert engine is not None
        self.addAsyncCleanup(engine.dispose)
        async with database.session_scope() as session:
            self.assertEqual(
                (await session.execute(text("SELECT value FROM sample"))).all(), [(1,)]
            )
            self.assertEqual(
                (await session.execute(text("SELECT count(*) FROM audit_logs"))).scalar(), 0
            )
            await session.execute(text("INSERT INTO sample VALUES (3)"))
        migrate.prepare_default_database(self.target)
        self.assertEqual(_values(self.target), [(1,), (3,)])
        self.assertEqual(_values(self.legacy), [(1,)])
        self.assertEqual(_values(self.backup), [(1,)])
        if os.name == "posix":
            for folder in self.home, self.target.parent, self.backup.parent:
                self.assertEqual(folder.stat().st_mode & 0o777, 0o700)
            for file in self.target, self.backup:
                self.assertEqual(file.stat().st_mode & 0o777, 0o600)

    def test_mda_dev_finds_previous_build_without_restoring_twice(self):
        self.legacy_connection(self.managed)
        with patch.object(paths, "source_root", return_value=self.project / ".mda" / "build"):
            os.environ["MDA_LOCAL_DEV"] = "1"
            migrate.prepare_default_database(self.target)
        self.assertEqual(_values(self.target), [(1,)])
        self.target.unlink()
        with self.assertRaisesRegex(RuntimeError, "已有迁移备份"):
            migrate.prepare_default_database(self.target)
        self.assertFalse(self.target.exists())

    def test_multiple_candidates_require_explicit_migration_and_never_overwrite(self):
        self.legacy_connection(self.legacy)
        self.legacy_connection(self.managed)
        with self.assertRaisesRegex(RuntimeError, "明确选择"):
            migrate.prepare_default_database(self.target)
        self.assertFalse(self.target.exists())
        with patch.object(sys, "argv", ["migrate", str(self.legacy)]):
            with redirect_stdout(io.StringIO()):
                self.assertEqual(migrate.main(), 0)
            with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as error:
                migrate.main()
            self.assertEqual(error.exception.code, 1)
        self.assertEqual(_values(self.target), [(1,)])

    async def test_bad_legacy_database_fails_closed(self):
        self.legacy.parent.mkdir(parents=True)
        self.legacy.write_bytes(b"broken")
        self.enterContext(patch.object(database, "_init_done", False))
        with self.assertLogs(database.__name__), self.assertRaises(database.DatabaseUnavailable):
            await database.ensure_initialized()
        self.assertFalse(self.target.exists())
        self.assertFalse(self.backup.exists())
        self.assertEqual(self.legacy.read_bytes(), b"broken")

    def test_custom_home_deployment_and_installed_package_skip_legacy_lookup(self):
        self.legacy_connection(self.legacy)
        custom = self.root / ("测试 ? 目录" if os.name == "posix" else "测试目录")
        with patch.dict(os.environ, {"HAVEN_HOME": str(custom)}):
            self.assertEqual(
                database._prepare_database().database, paths.database_path().as_posix()
            )
            self.assertEqual(paths.database_path().stat().st_size, 0)
            if os.name == "posix":
                self.assertEqual(paths.database_path().stat().st_mode & 0o777, 0o600)
        with patch.dict(os.environ, {"MDA_DEPLOYMENT_NAME": "test"}):
            self.assertIsNone(migrate._legacy_database())
        with patch.object(paths, "source_root", return_value=None):
            self.assertIsNone(migrate._legacy_database())

    def test_explicit_urls_do_not_migrate(self):
        self.legacy_connection(self.legacy)
        for url in (
            "sqlite+aiosqlite:///:memory:",
            "sqlite+aiosqlite:///file:memdb?mode=memory&uri=true",
            f"sqlite+aiosqlite:///{self.target.as_posix()}",
            "postgresql+asyncpg://localhost/example",
        ):
            with self.subTest(url=url), patch.dict(os.environ, {"DATABASE_URL": url}):
                database._prepare_database()
                self.assertFalse(self.target.exists())
                self.assertFalse(self.backup.exists())
