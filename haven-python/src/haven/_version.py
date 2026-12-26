"""Hatchling 和源码运行共用的版本入口，仅依赖标准库。"""

from __future__ import annotations

import re
from pathlib import Path


def _read_version() -> str:
    package = Path(__file__).resolve().parent
    if package.parent.name != "src":
        # 已安装的 wheel 使用构建时写入的元数据，不依赖仓库路径。
        from importlib.metadata import version

        return version("haven")

    project = package.parent.parent
    if (project / ".mda-build").is_file() and project.parent.name == ".mda":
        # mda dev 在 haven-python/.mda/build 中运行。
        project = project.parent.parent
    # 源码发行包自带 VERSION 快照，仓库内只有根目录的 VERSION。
    path = project / "VERSION"
    if not path.is_file():
        path = project.parent / "VERSION"
    value = path.read_text(encoding="utf-8").strip()
    if not re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}", value):
        raise ValueError("VERSION 必须是单行主版本号.次版本号.修订号")
    return value


__version__ = _read_version()
