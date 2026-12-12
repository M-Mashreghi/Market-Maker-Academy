#!/usr/bin/env python3
"""Independent Python reference for the `mma-sfc32-v1` PRNG (TASK-1.2).

This is a second implementation of the algorithm specified in ADR-0007 and
src/core/engine/prng.ts, written from the specification. The pinned vectors in
src/core/engine/prng-vectors.json must match BOTH implementations.

  python scripts/reference/prng_reference.py          # check pinned vectors (exit 1 on mismatch)
  python scripts/reference/prng_reference.py --write  # regenerate the vector file (needs a new algorithm id!)
"""
import json
import sys
from pathlib import Path

ALGORITHM = "mma-sfc32-v1"
MASK = 0xFFFFFFFF
VECTORS = Path(__file__).resolve().parents[2] / "src" / "core" / "engine" / "prng-vectors.json"


def fnv1a32(data: bytes) -> int:
    h = 0x811C9DC5
    for byte in data:
        h ^= byte
        h = (h * 0x01000193) & MASK
    return h


class Sfc32:
    def __init__(self, text: str):
        words = [fnv1a32(f"{ALGORITHM}#{i}:{text}".encode("utf-8")) for i in range(4)]
        self.a, self.b, self.c, self.d = words
        for _ in range(12):
            self.next()

    def next(self) -> int:
        t = (self.a + self.b + self.d) & MASK
        self.d = (self.d + 1) & MASK
        self.a = self.b ^ (self.b >> 9)
        self.b = (self.c + ((self.c << 3) & MASK)) & MASK
        self.c = (((self.c << 21) & MASK) | (self.c >> 11)) & MASK
        self.c = (self.c + t) & MASK
        return t

    def int_below(self, bound: int) -> int:
        limit = 2**32 - (2**32 % bound)
        while True:
            value = self.next()
            if value < limit:
                return value % bound


def build() -> dict:
    seeds = ["example-seed-0001", "S01-daily-2026-12-12", "café ☕ \U0001F600"]
    data = {"algorithm": ALGORITHM, "seeds": [], "streams": [], "intBelow": []}
    for seed in seeds:
        g = Sfc32(seed)
        data["seeds"].append({"seed": seed, "first20": [g.next() for _ in range(20)]})
    for seed, name in [("example-seed-0001", "agent/noise-1"), ("example-seed-0001", "agent/noise-2")]:
        g = Sfc32(f"{seed}/{name}")
        data["streams"].append({"seed": seed, "name": name, "first5": [g.next() for _ in range(5)]})
    g = Sfc32("example-seed-0001")
    data["intBelow"].append({"seed": "example-seed-0001", "bound": 6, "first20": [g.int_below(6) for _ in range(20)]})
    g = Sfc32("example-seed-0001")
    data["intBelow"].append({"seed": "example-seed-0001", "bound": 3000000000, "first10": [g.int_below(3000000000) for _ in range(10)]})
    return data


def main() -> int:
    data = build()
    if "--write" in sys.argv:
        VECTORS.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\n")
        print(f"Wrote {VECTORS}")
        return 0
    pinned = json.loads(VECTORS.read_text(encoding="utf-8"))
    if pinned != data:
        print("FAIL: Python reference does not reproduce the pinned mma-sfc32-v1 vectors.")
        return 1
    print(f"PASS: Python reference reproduces all pinned {ALGORITHM} vectors.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
