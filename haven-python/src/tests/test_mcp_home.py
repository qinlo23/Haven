"""用户 MCP 覆盖、环境优先级与 MDA 声明隔离的离线回归。"""

from __future__ import annotations

import json
import os
import runpy
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from haven.config import mcp, paths
from haven.config.settings import Settings


def manifest(name: str) -> str:
    return json.dumps(
        {
            name: {
                "url": "https://example.invalid/mcp",
                "headers": {"Authorization": "${HAVEN_TEST_TOKEN}"},
                "include_tools": ["search"],
            }
        }
    )


class McpHomeTests(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.home = root / "user"
        self.home.mkdir()
        self.enterContext(patch.dict(os.environ, {"HAVEN_HOME": str(self.home)}, clear=True))

        # 与 MDA 的提取环境相同，仅复制声明、配置及标准库读取器。
        project = Path(__file__).resolve().parents[2]
        self.config = root / "src/haven/config"
        self.config.mkdir(parents=True)
        (root / "tools").mkdir()
        (root / "pyproject.toml").touch()
        self.entry = root / "tools/mcp.py"
        shutil.copy2(project / "tools/mcp.py", self.entry)
        for name in ("paths.py", "mcp.py"):
            shutil.copy2(project / "src/haven/config" / name, self.config / name)

        (self.config / "mcp.json").write_text(manifest("builtin"), encoding="utf-8")
        (root / ".env").write_text("HAVEN_TEST_TOKEN=project\n", encoding="utf-8")
        self.enterContext(patch.object(paths, "source_root", return_value=root))
        self.enterContext(patch.object(mcp, "_MCP_FILE", self.config / "mcp.json"))
        self.enterContext(patch.object(mcp, "_ENV_FILE", root / ".env"))
        mcp.load_mcp_servers.cache_clear()
        mcp._dotenv.cache_clear()
        self.addCleanup(mcp.load_mcp_servers.cache_clear)
        self.addCleanup(mcp._dotenv.cache_clear)

    def test_user_dotenv_applies_to_builtin_manifest(self):
        (self.home / ".env").write_text('export HAVEN_TEST_TOKEN="user"\n', encoding="utf-8")
        self.assertEqual(mcp.load_mcp_servers()["builtin"]["headers"], {"Authorization": "user"})
        os.environ["HAVEN_TEST_TOKEN"] = "process"
        mcp.load_mcp_servers.cache_clear()
        self.assertEqual(mcp.load_mcp_servers()["builtin"]["headers"], {"Authorization": "process"})

    def test_empty_or_invalid_user_manifest_never_enables_builtin(self):
        path = self.home / "mcp.json"
        for text in ("", "{}", '{"docs": {"include_tools": []}}'):
            path.write_text(text, encoding="utf-8")
            mcp.load_mcp_servers.cache_clear()
            self.assertEqual(mcp.load_mcp_servers(), {})
        path.write_text("{", encoding="utf-8")
        mcp.load_mcp_servers.cache_clear()
        with self.assertRaises(ValueError):
            mcp.load_mcp_servers()
        with self.assertLogs("haven.config.settings", level="WARNING"):
            self.assertEqual(Settings(_env_file=None).mcp_servers, {})

    def test_mda_dev_and_deployment_agree_with_policy(self):
        (self.home / "mcp.json").write_text(manifest("personal"), encoding="utf-8")
        (self.home / ".env").write_text("HAVEN_TEST_TOKEN=user\n", encoding="utf-8")
        # 提取阶段默认不接触用户清单和用户密钥。
        declaration = runpy.run_path(str(self.entry))["mcp"]
        self.assertEqual(
            declaration.config["servers"]["builtin"]["headers"], {"Authorization": "project"}
        )
        (self.entry.parents[1] / ".mda-build").touch()
        for env, server, token in (
            ({"MDA_LOCAL_DEV": "1"}, "personal", "user"),
            ({"MDA_DEPLOYMENT_NAME": "deployed"}, "builtin", "project"),
            ({}, "builtin", "project"),
        ):
            with self.subTest(env=env), patch.dict(os.environ, env):
                mcp.load_mcp_servers.cache_clear()
                declaration = runpy.run_path(str(self.entry))["mcp"]
                servers = declaration.config["servers"]
                policy = Settings(_env_file=None).mcp_servers
                self.assertEqual(list(servers), [server])
                self.assertEqual(list(policy), [server])
                self.assertEqual(servers[server]["headers"], {"Authorization": token})
                self.assertEqual(policy[server].headers, servers[server]["headers"])
                self.assertEqual(policy[server].include_tools, servers[server]["include_tools"])
