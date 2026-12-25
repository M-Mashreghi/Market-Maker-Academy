"""Negative tests for scripts/check_plan.py: links, task DAG and English-only policy (TASK-0.7.5).

Each test copies the plan files into a temporary directory, injects one defect
and asserts that the checker exits 1 naming that defect.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
COPY_DIRS = ["docs", "specs", "examples", "scripts"]
COPY_FILES = ["README.md", "GETTING_STARTED.md", "CLAUDE.md", ".cursorrules", "SECURITY.md", "CONTRIBUTING.md", "CODE_OF_CONDUCT.md", "LICENSE"]


class CheckPlanNegativeTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        for d in COPY_DIRS:
            shutil.copytree(ROOT / d, self.root / d, ignore=shutil.ignore_patterns("__pycache__"))
        for f in COPY_FILES:
            shutil.copy(ROOT / f, self.root / f)

    def tearDown(self):
        self._tmp.cleanup()

    def run_check(self):
        env = dict(os.environ, PYTHONIOENCODING="utf-8")
        return subprocess.run([sys.executable, str(self.root / "scripts" / "check_plan.py")],
                              capture_output=True, text=True, encoding="utf-8", env=env)

    def test_unmodified_copy_passes(self):
        result = self.run_check()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_broken_relative_link_fails(self):
        doc = self.root / "docs" / "DATA_CONTRACTS.md"
        doc.write_text(doc.read_text(encoding="utf-8") + "\n[gone](./DOES_NOT_EXIST.md)\n", encoding="utf-8")
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn(f"Broken relative link: {Path('docs', 'DATA_CONTRACTS.md')} -> ./DOES_NOT_EXIST.md", result.stdout)

    def test_dependency_cycle_fails(self):
        index_path = self.root / "docs" / "tasks" / "index.json"
        index = json.loads(index_path.read_text(encoding="utf-8"))
        by_id = {t["id"]: t for t in index["tasks"]}
        by_id["0.1"]["depends_on"] = ["0.2"]  # 0.2 already depends on 0.1
        index_path.write_text(json.dumps(index), encoding="utf-8")
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("Dependency cycle", result.stdout)

    def test_non_english_script_fails(self):
        arabic = "".join(chr(c) for c in (0x633, 0x644, 0x627, 0x645))  # escaped: this file must stay English-only
        (self.root / "docs" / "NOTE.md").write_text("Title " + arabic + "\n", encoding="utf-8")
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("Arabic/Persian script found in English-only source", result.stdout)

    def test_non_ascii_filename_fails(self):
        (self.root / "docs" / ("caf" + chr(0xE9) + ".md")).write_text("x\n", encoding="utf-8")
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("Non-English/non-ASCII filename", result.stdout)


if __name__ == "__main__":
    unittest.main()
