"""仅在本地读取个人配置。配置损坏时停止启动，避免误用另一身份或数据库。"""

from __future__ import annotations

import os
from typing import Any

import yaml
from dotenv import dotenv_values
from pydantic import BaseModel, ConfigDict, ValidationError

from haven.config import paths
from haven.config.model import AgentModelSettings


class UserConfigError(ValueError):
    """可直接展示给用户的配置错误，不包含配置内容。"""


class _ModelConfig(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    params: AgentModelSettings | None = None


class _UserConfig(BaseModel):
    model_config = ConfigDict(extra="forbid")

    owner_id: str | None = None
    database_url: str | None = None
    log_level: str | None = None
    model: _ModelConfig | None = None


def load_user_config() -> dict[str, Any]:
    """将用户 YAML 的显式非空项转换为 Settings 的字段，保留内置模型的未覆盖项。"""
    try:
        raw = yaml.safe_load(paths.config_file().read_text(encoding="utf-8"))
        config = _UserConfig.model_validate({} if raw is None else raw)
    except FileNotFoundError:
        return {}
    except OSError, UnicodeError, yaml.YAMLError, ValidationError:
        raise UserConfigError("无法读取用户 config.yaml，请检查文件权限、格式和字段。") from None

    values = {
        "HAVEN_OWNER_ID": config.owner_id,
        "database_url": config.database_url,
        "log_level": config.log_level,
        "agent_model": config.model.name if config.model else None,
    }
    settings: dict[str, Any] = {k: v.strip() for k, v in values.items() if v and v.strip()}
    if config.model and config.model.params:
        settings["model_params"] = config.model.params.model_dump(exclude_unset=True)
    return settings


def load_model_environment() -> None:
    """模型 SDK 从进程环境取值，仅补充缺失的模型凭据和端点。

    不把整个 .env 提升为进程环境，否则旧文件可能改变 HAVEN_HOME、身份和配置优先级。
    """
    files = [paths.env_file()]
    if paths.use_user_config():
        files.insert(0, paths.user_env_file())
    for path in files:
        for key, value in dotenv_values(path).items():
            if (
                key.endswith(("_API_KEY", "_BASE_URL", "_API_BASE"))
                and value
                and not os.getenv(key)
            ):
                os.environ[key] = value
