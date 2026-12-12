import { describe, expect, it } from 'vitest';
import { unwrap } from '../domain/result';
import vectors from './prng-vectors.json';
import { createPrng, deriveStream, fnv1a32, nextIntBelow, nextIntInRange, nextUint32, sampleUint32, utf8Bytes, PRNG_ALGORITHM_ID } from './prng';

const code = (r: { ok: boolean; rejection?: { code: string } }) => (r.ok ? 'ok' : r.rejection?.code);

describe('mma-sfc32-v1 reference vectors (shared with scripts/reference/prng_reference.py)', () => {
  it('uses the pinned algorithm id', () => {
    expect(vectors.algorithm).toBe(PRNG_ALGORITHM_ID);
  });

  it.each(vectors.seeds.map((v) => [v.seed, v.first20] as const))('reproduces the first 20 outputs for seed %j', (seed, first20) => {
    expect(sampleUint32(unwrap(createPrng(seed)), 20)).toEqual(first20);
  });

  it.each(vectors.streams.map((v) => [v.seed, v.name, v.first5] as const))('reproduces substream %j / %j', (seed, name, first5) => {
    expect(sampleUint32(unwrap(deriveStream(seed, name)), 5)).toEqual(first5);
  });

  it('reproduces unbiased bounded draws, including a bound that forces rejection sampling', () => {
    const [small, large] = vectors.intBelow;
    let state = unwrap(createPrng(small?.seed));
    const dice: number[] = [];
    for (let i = 0; i < 20; i += 1) {
      const draw = nextIntBelow(state, small?.bound ?? 0);
      dice.push(draw.value);
      state = draw.state;
    }
    expect(dice).toEqual(small?.first20);
    state = unwrap(createPrng(large?.seed));
    const big: number[] = [];
    for (let i = 0; i < 10; i += 1) {
      const draw = nextIntBelow(state, large?.bound ?? 0);
      big.push(draw.value);
      state = draw.state;
    }
    expect(big).toEqual(large?.first10);
  });
});

describe('PRNG behaviour', () => {
  it('FNV-1a and UTF-8 helpers match known values', () => {
    expect(fnv1a32([])).toBe(0x811c9dc5);
    expect(fnv1a32(utf8Bytes('a') ?? [])).toBe(0xe40c292c);
    expect(utf8Bytes('é€\u{1F600}')).toEqual([0xc3, 0xa9, 0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80]);
    expect(utf8Bytes('\ud800')).toBeNull();
  });

  it('is immutable: drawing returns a new state and the old state replays the same value', () => {
    const start = unwrap(createPrng('immutability'));
    const first = nextUint32(start);
    expect(Object.isFrozen(start)).toBe(true);
    expect(nextUint32(start).value).toBe(first.value);
    expect(first.state).not.toBe(start);
  });

  it('streams are independent of each other and of the root stream', () => {
    const root = sampleUint32(unwrap(createPrng('seed-x')), 5);
    const a = sampleUint32(unwrap(deriveStream('seed-x', 'agent/a')), 5);
    const b = sampleUint32(unwrap(deriveStream('seed-x', 'agent/b')), 5);
    expect(new Set([root.join(), a.join(), b.join()]).size).toBe(3);
  });

  it.each(['', 'x'.repeat(257), '\udc00lone', 42, null])('rejects invalid seed %j', (seed) => {
    expect(code(createPrng(seed))).toBe('INVALID_SEED');
  });

  it('accepts 256 code points (not UTF-16 units) and rejects bad stream names', () => {
    expect(code(createPrng('\u{1F600}'.repeat(256)))).toBe('ok');
    expect(code(deriveStream('seed', 'bad name'))).toBe('INVALID_SEED');
    expect(code(deriveStream('seed', ''))).toBe('INVALID_SEED');
  });

  it('bounded draws stay in range and validate arguments', () => {
    let state = unwrap(createPrng('range'));
    for (let i = 0; i < 1_000; i += 1) {
      const draw = nextIntInRange(state, -3, 3);
      expect(draw.value).toBeGreaterThanOrEqual(-3);
      expect(draw.value).toBeLessThanOrEqual(3);
      state = draw.state;
    }
    expect(nextIntBelow(state, 1).value).toBe(0);
    expect(() => nextIntBelow(state, 0)).toThrow(RangeError);
    expect(() => nextIntBelow(state, 1.5)).toThrow(RangeError);
    expect(() => nextIntInRange(state, 5, 4)).toThrow(RangeError);
  });

  it('bounded draws are roughly uniform (chi-square sanity check, fixed seed)', () => {
    let state = unwrap(createPrng('uniformity'));
    const counts = new Array<number>(6).fill(0);
    const n = 60_000;
    for (let i = 0; i < n; i += 1) {
      const draw = nextIntBelow(state, 6);
      counts[draw.value] = (counts[draw.value] ?? 0) + 1;
      state = draw.state;
    }
    const expected = n / 6;
    const chi2 = counts.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
    expect(chi2).toBeLessThan(20.5); // p ~ 0.001 for 5 degrees of freedom
  });
});
