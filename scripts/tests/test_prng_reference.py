"""The independent Python PRNG reference must reproduce the vectors pinned for the TypeScript engine."""
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "reference"))

import prng_reference as ref  # noqa: E402


class PrngReferenceTests(unittest.TestCase):
    def test_pinned_vectors_match_reference(self):
        result = subprocess.run([sys.executable, str(Path(ref.__file__))], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout)

    def test_fnv1a_known_values(self):
        self.assertEqual(ref.fnv1a32(b""), 0x811C9DC5)
        self.assertEqual(ref.fnv1a32(b"a"), 0xE40C292C)

    def test_changing_the_seed_changes_the_stream(self):
        self.assertNotEqual(ref.Sfc32("a").next(), ref.Sfc32("b").next())


if __name__ == "__main__":
    unittest.main()
