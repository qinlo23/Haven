"""MCP 服务器清单的标准库读取器，供运行时策略和 MDA 原生声明共用。

本地优先读取用户 mcp.json；仅在其缺失时使用包内清单，不合并白名单。
构建和部署只读取包内清单。空白、空对象或没有非空 include_tools 则关闭。
字符串值中的 `${VAR}` 从进程、用户 .env（仅本地）、项目 .env 依次读取。
无效 JSON、清单结构或缺失变量均报错，避免误启用其他服务器。
"""

from __future__ import annotations

import json
import os
import re
from functools import lru_cache
from pathlib import Path
from runpy import run_path
from types import SimpleNamespace
from typing import cast

if __package__:
    from haven.config import paths
else:
    # MDA 在仅安装 SDK 的环境中通过 run_path 提取声明，尚不能导入 haven 包。
    paths = SimpleNamespace(**run_path(str(Path(__file__).with_name("paths.py"))))


_MCP_FILE = Path(__file__).resolve().with_name("mcp.json")
_ENV_FILE = paths.env_file()
_VAR_PATTERN = re.compile(r"\$\{([A-Za-z_][A-Za-z0-9_]*)\}")


@lru_cache(maxsize=2)
def _dotenv(path: Path) -> dict[str, str]:
    """标准库读取单行 KEY=value，兼容 export 和成对引号。"""
    values: dict[str, str] = {}
    try:
        text = path.read_text(encoding="utf-8")
    except FileNotFoundError:
        return values
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.removeprefix("export ").strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        values[key] = value
    return values


def _lookup(name: str, user_env: Path | None) -> str | None:
    """空串按未设置处理；只在确实需要变量时才读取 .env。"""
    return (
        os.environ.get(name)
        or (user_env is not None and _dotenv(user_env).get(name))
        or _dotenv(_ENV_FILE).get(name)
        or None
    )


def _substitute(node: object, user_env: Path | None) -> object:
    """递归替换字符串值里的 `${VAR}`；键保持字面量（服务器名不参与插值）。"""
    if isinstance(node, str):

        def replace(match: re.Match[str]) -> str:
            value = _lookup(match.group(1), user_env)
            if value is None:
                raise ValueError(f"mcp.json 引用了未设置的环境变量 ${{{match.group(1)}}}")
            return value

        return _VAR_PATTERN.sub(replace, node)
    if isinstance(node, dict):
        return {key: _substitute(value, user_env) for key, value in node.items()}
    if isinstance(node, list):
        return [_substitute(item, user_env) for item in node]
    return node


@lru_cache(maxsize=2)
def load_mcp_servers(allow_user_config: bool = True) -> dict[str, dict[str, object]]:
    """已启用的服务器，结果带缓存，修改配置后需重启进程。"""
    local = allow_user_config and paths.use_user_config()
    candidates = (paths.mcp_file(), _MCP_FILE) if local else (_MCP_FILE,)
    for path in candidates:
        try:
            text = path.read_text(encoding="utf-8")
        except FileNotFoundError:
            continue
        break
    else:
        return {}
    if not text.strip():
        return {}
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ValueError(f"mcp.json JSON 解析失败：{exc}") from exc
    if not isinstance(parsed, dict):
        raise ValueError("mcp.json 必须是 JSON 对象（服务器名 -> 配置）")
    # 顶层已校验为 dict，_substitute 对 dict 返回 dict；cast 仅用于类型收窄。
    user_env = paths.user_env_file() if local else None
    substituted = cast("dict[str, object]", _substitute(parsed, user_env))
    servers: dict[str, dict[str, object]] = {}
    for name, config in substituted.items():
        if not isinstance(config, dict):
            raise ValueError(f"mcp.json 中 {name!r} 的配置必须是 JSON 对象")
        include = config.get("include_tools")
        if isinstance(include, list) and include:
            servers[str(name)] = config
    return servers
