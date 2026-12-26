"""旧版 SQLite 一次性迁移。手动执行：python -m haven.storage.migrate 旧库路径。"""

from __future__ import annotations

import argparse
import logging
import os
import shutil
import sqlite3
import stat
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4

from haven.config import paths

_logger = logging.getLogger(__name__)


def _legacy_database() -> Path | None:
    """只探测本份源码的两个历史默认位置，禁止跨实例或从陌生工作目录导入。"""
    if os.getenv("HAVEN_HOME", "").strip() or not paths.use_user_config():
        return None
    root = paths.source_root()
    if root is None:
        return None
    if root.name == "build" and root.parent.name == ".mda":
        root = root.parent.parent
    candidates = [base / ".data" / "haven.db" for base in (root, root / ".mda" / "build")]
    found = [candidate for candidate in candidates if candidate.exists(follow_symlinks=False)]
    if len(found) > 1:
        raise RuntimeError(
            "源码和 MDA 目录中都有旧库，请用 python -m haven.storage.migrate 旧库路径 明确选择。"
        )
    return found[0] if found else None


def _snapshot(source: Path, snapshot: Path) -> None:
    """SQLite 在线备份包含 WAL 中已提交的记录。只读打开源库，校验失败时禁止切换。"""
    info = source.lstat()
    if not stat.S_ISREG(info.st_mode) or not info.st_size:
        raise ValueError("旧数据库必须是非空的普通文件。")
    snapshot.touch(mode=0o600, exist_ok=False)

    def check_lock(status: int, remaining: int, total: int) -> None:
        # backup 默认会无限重试繁忙的源库，避免卡住对话。
        if status in (sqlite3.SQLITE_BUSY, sqlite3.SQLITE_LOCKED):
            raise RuntimeError("旧数据库被占用，请关闭旧版 Haven 后再试。")

    with (
        closing(sqlite3.connect(source.absolute().as_uri() + "?mode=ro", uri=True)) as original,
        closing(sqlite3.connect(snapshot)) as copy,
    ):
        original.backup(copy, progress=check_lock)
        if copy.execute("PRAGMA integrity_check").fetchone() != ("ok",):
            raise ValueError("旧数据库快照完整性校验失败。")


def _migrate(source: Path, target: Path, *, automatic: bool) -> Path:
    """发布独立的备份和工作副本。临时文件与各自目标同盘，硬链接保证原子创建且不覆盖。"""
    if target.exists(follow_symlinks=False):
        raise FileExistsError("目标数据库已存在，拒绝覆盖。")
    backups = target.parent.parent / "backups"
    paths.ensure_private_dir(backups)
    backup = backups / "haven-legacy.db"
    if backup.exists(follow_symlinks=False):
        if automatic:
            raise RuntimeError(
                "已有迁移备份，禁止自动恢复旧数据。请用 python -m haven.storage.migrate 旧库路径 选择来源。"
            )
        backup = backups / f"haven-legacy-{uuid4().hex}.db"

    with TemporaryDirectory(dir=backups) as first, TemporaryDirectory(dir=target.parent) as second:
        snapshot = Path(first) / backup.name
        working = Path(second) / target.name
        _snapshot(source, snapshot)
        shutil.copyfile(snapshot, working)
        working.chmod(0o600)
        os.link(snapshot, backup)
        os.link(working, target)
    return backup


def prepare_default_database(target: Path) -> None:
    """首次使用时才创建目录并查找旧库。保留已有数据库和旧版文件。"""
    paths.ensure_private_dir(target.parent.parent)
    paths.ensure_private_dir(target.parent)
    if target.exists(follow_symlinks=False):
        return
    source = _legacy_database()
    if source is not None:
        _migrate(source, target, automatic=True)
        _logger.info("旧版 SQLite 已迁移，旧库和独立备份已保留。")
    else:
        # 在 SQLite 打开前设置权限，避免短暂生成受系统默认权限控制的文件。
        target.touch(mode=0o600, exist_ok=False)


def main() -> int:
    """显式导入指定旧库，供其他历史启动目录与自定义用户目录使用。"""
    parser = argparse.ArgumentParser(description="将旧 SQLite 导入 Haven 用户目录，保留原文件。")
    parser.add_argument("source", type=Path, help="旧版 haven.db 文件路径")
    args = parser.parse_args()
    try:
        target = paths.database_path()
        paths.ensure_private_dir(target.parent.parent)
        paths.ensure_private_dir(target.parent)
        backup = _migrate(args.source.expanduser(), target, automatic=False)
    except (OSError, sqlite3.Error, ValueError, RuntimeError) as exc:
        parser.exit(1, f"迁移失败，旧库已保留。{exc}\n")
    print(f"已导入 {target}，备份保存在 {backup}。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
