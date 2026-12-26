"""Haven 的路径约定。MDA 提取器也会独立执行本模块，仅使用标准库。"""

from __future__ import annotations

import os
from pathlib import Path


def source_root() -> Path | None:
    """仅按实际源码位置识别项目，不从启动目录寻找同名仓库。"""
    package = Path(__file__).resolve().parents[1]
    if package.parent.name == "src":
        candidate = package.parent.parent
        if (candidate / "pyproject.toml").is_file():
            return candidate
    return None


def env_file() -> Path:
    """兼容旧配置，源码使用项目根 .env，wheel 安装使用启动目录 .env。"""
    return (source_root() or Path.cwd()) / ".env"


def use_user_config() -> bool:
    """独立模式与 mda dev 读取本机配置，部署与构建产物默认隔离。"""
    if os.getenv("MDA_DEPLOYMENT_NAME") or os.getenv("LANGSMITH_DEPLOYMENT_NAME"):
        return False
    if os.getenv("MDA_LOCAL_DEV") == "1":
        return True
    root = source_root()
    return root is None or not (root / ".mda-build").is_file()


def haven_home() -> Path:
    """仅由进程环境决定，不能由目录中的配置反过来更改。"""
    override = os.getenv("HAVEN_HOME", "").strip()
    if override:
        return Path(override).expanduser().resolve()
    return Path.home() / ".haven"


def database_path() -> Path:
    return haven_home() / "data" / "haven.db"


def user_env_file() -> Path:
    return haven_home() / ".env"


def config_file() -> Path:
    return haven_home() / "config.yaml"


def mcp_file() -> Path:
    return haven_home() / "mcp.json"


def ensure_private_dir(path: Path) -> None:
    """只设置新建目录的权限，保留用户已有目录的访问策略。"""
    path.mkdir(mode=0o700, parents=True, exist_ok=True)
