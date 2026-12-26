"""版本号在源码、命令行和构建目录间保持一致。"""

from __future__ import annotations

import runpy
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import haven


class VersionTests(unittest.TestCase):
    def test_cli_and_source_use_root_version(self):
        root = Path(__file__).resolve().parents[3]
        version = (root / "VERSION").read_text(encoding="utf-8").strip()
        self.assertEqual(haven.__version__, version)
        result = subprocess.run(
            [sys.executable, "-I", "-m", "haven", "--version"],
            cwd=root,
            capture_output=True,
            text=True,
            check=True,
        )
        self.assertEqual(result.stdout.strip(), f"haven {version}")

    def test_build_layouts_and_invalid_version(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            project = root / "haven-python"
            build = project / ".mda/build"
            for folder in (project, build):
                package = folder / "src/haven"
                package.mkdir(parents=True)
                shutil.copy2(Path(haven.__file__).with_name("_version.py"), package)
            (build / ".mda-build").touch()
            version = root / "VERSION"
            version.write_text("2.3.4\n", encoding="utf-8")
            self.assertEqual(
                runpy.run_path(str(build / "src/haven/_version.py"))["__version__"], "2.3.4"
            )
            version.write_text("invalid", encoding="utf-8")
            source = project / "src/haven/_version.py"
            with self.assertRaises(ValueError):
                runpy.run_path(str(source))
            (project / "VERSION").write_text("2.3.5\n", encoding="utf-8")
            self.assertEqual(runpy.run_path(str(source))["__version__"], "2.3.5")
