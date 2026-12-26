"""个人配置与模型初始化测试。只读写临时目录，模型工厂使用替身。"""

from __future__ import annotations

import os
import tempfile
import unittest
from contextlib import chdir
from pathlib import Path
from unittest.mock import patch

from haven.config import model, paths
from haven.config.model import load_model_name, load_model_params
from haven.config.settings import Settings
from haven.config.user import UserConfigError


class UserConfigTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.project = self.root / "project"
        self.project.mkdir()
        self.home = self.root / ".haven"
        self.enterContext(patch.dict(os.environ, {}, clear=True))
        self.enterContext(patch.object(Path, "home", return_value=self.root))
        self.enterContext(patch.object(paths, "source_root", return_value=self.project))

    def test_paths_are_lazy_and_independent_of_cwd(self):
        with chdir(self.project):
            expected = self.home / "data/haven.db"
            self.assertEqual(paths.database_path(), expected)
            self.assertEqual(Settings().database_url, f"sqlite+aiosqlite:///{expected.as_posix()}")
        self.assertFalse(self.home.exists())
        os.environ["HAVEN_HOME"] = str(self.root / "custom")
        self.assertEqual(paths.config_file(), self.root / "custom/config.yaml")
        self.assertEqual(paths.mcp_file(), self.root / "custom/mcp.json")
        self.assertEqual(paths.user_env_file(), self.root / "custom/.env")
        self.assertNotIn("database_url", Settings().model_fields_set)

    def test_user_yaml_overrides_project_but_fills_missing_model_parameters(self):
        self.home.mkdir()
        paths.env_file().write_text("HAVEN_OWNER_ID=project\nLOG_LEVEL=WARNING\n", encoding="utf-8")
        paths.config_file().write_text(
            "owner_id: personal\n"
            "database_url: sqlite+aiosqlite:///personal.db\n"
            "model:\n  name: provider:personal\n  params:\n    max_tokens: 73\n",
            encoding="utf-8",
        )
        settings = Settings()
        self.assertEqual(settings.owner_id, "personal")
        self.assertEqual(settings.log_level, "WARNING")
        self.assertEqual(settings.database_url, "sqlite+aiosqlite:///personal.db")
        self.assertIn("database_url", settings.model_fields_set)
        self.assertEqual(settings.agent_model, "provider:personal")
        self.assertEqual(settings.model_params.max_tokens, 73)
        self.assertEqual(settings.model_params.temperature, load_model_params()["temperature"])

    def test_environment_priority_and_empty_placeholders(self):
        self.home.mkdir()
        paths.env_file().write_text("HAVEN_OWNER_ID=project\n", encoding="utf-8")
        paths.config_file().write_text("owner_id: yaml\nlog_level: ERROR\n", encoding="utf-8")
        paths.user_env_file().write_text(
            "HAVEN_OWNER_ID=dotenv\nDATABASE_URL=\nAGENT_MODEL=provider:dotenv\nLOG_LEVEL=\n",
            encoding="utf-8",
        )
        settings = Settings()
        self.assertEqual(settings.owner_id, "dotenv")
        self.assertEqual(settings.agent_model, "provider:dotenv")
        self.assertEqual(settings.log_level, "ERROR")
        self.assertNotIn("database_url", settings.model_fields_set)
        os.environ.update(HAVEN_OWNER_ID="process", DATABASE_URL="postgresql+asyncpg://host/db")
        self.assertEqual(Settings().owner_id, "process")
        self.assertEqual(Settings().database_url, os.environ["DATABASE_URL"])

    def test_model_credentials_dont_change_home_or_promote_project_settings(self):
        self.home.mkdir()
        paths.env_file().write_text(
            "DEEPSEEK_API_KEY=project\nHAVEN_OWNER_ID=project\nHAVEN_HOME=/unexpected\n",
            encoding="utf-8",
        )
        paths.user_env_file().write_text(
            "DEEPSEEK_API_KEY=user\nOPENAI_API_KEY=user\nHAVEN_HOME=/other\n",
            encoding="utf-8",
        )
        os.environ["OPENAI_API_KEY"] = "process"
        with patch("haven.config.settings.init_chat_model") as create:
            settings = Settings()
            self.assertIs(settings.chat_model, create.return_value)
            self.assertIs(settings.structured_chat_model, create.return_value)
        self.assertEqual(os.environ["DEEPSEEK_API_KEY"], "user")
        self.assertEqual(os.environ["OPENAI_API_KEY"], "process")
        self.assertEqual(paths.haven_home(), self.home)
        self.assertNotIn("HAVEN_OWNER_ID", os.environ)
        self.assertNotIn("HAVEN_HOME", os.environ)

    def test_deployment_ignores_user_dotenv_yaml_and_credentials(self):
        self.home.mkdir()
        paths.env_file().write_text("HAVEN_OWNER_ID=project\n", encoding="utf-8")
        paths.user_env_file().write_text(
            "HAVEN_OWNER_ID=user\nDEEPSEEK_API_KEY=user\n", encoding="utf-8"
        )
        paths.config_file().write_text("model: {name: personal}", encoding="utf-8")
        (self.project / ".mda-build").touch()
        self.assertEqual(Settings().owner_id, "project")
        os.environ["MDA_LOCAL_DEV"] = "1"
        self.assertEqual(Settings().owner_id, "user")
        os.environ["MDA_DEPLOYMENT_NAME"] = "deployment"
        with patch("haven.config.settings.init_chat_model") as create:
            settings = Settings()
            self.assertEqual(settings.owner_id, "project")
            self.assertEqual(settings.agent_model, load_model_name())
            self.assertIs(settings.chat_model, create.return_value)
        self.assertNotIn("DEEPSEEK_API_KEY", os.environ)

    def test_invalid_config_fails_without_disclosing_values_or_creating_a_database(self):
        self.home.mkdir()
        for text in ("owner_id: [sensitive", "model: {params: {top_p: 2}}", "unknown: sensitive"):
            with self.subTest(text=text):
                paths.config_file().write_text(text, encoding="utf-8")
                with self.assertRaises(UserConfigError) as error:
                    Settings()
                self.assertNotIn("sensitive", str(error.exception))
                self.assertFalse(paths.database_path().exists())

    def test_invalid_builtin_parameters_use_code_defaults_and_user_overrides(self):
        builtin = self.project / "model.yaml"
        builtin.write_text("model: {params: {temperature: 5}}", encoding="utf-8")
        self.home.mkdir()
        paths.config_file().write_text("model: {params: {max_tokens: 82}}", encoding="utf-8")
        load_model_params.cache_clear()
        self.addCleanup(load_model_params.cache_clear)
        with patch.object(model, "_MODEL_FILE", builtin), self.assertLogs(model.__name__):
            settings = Settings()
        self.assertEqual(settings.model_params.temperature, model.AgentModelSettings().temperature)
        self.assertEqual(settings.model_params.max_tokens, 82)
