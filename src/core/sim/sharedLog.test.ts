import { describe, expect, it } from 'vitest';
import { SharedIdSet, SharedLog } from './sharedLog';

describe('shared append-only log', () => {
  it('each state sees only its own items, also after a branch from an older state', () => {
    const a = SharedLog.empty<number>().append([1, 2]);
    const b = a.append([3]);
    const dropped = b.append([4, 5]);
    const c = b.append([9]); // branch: b is no longer the newest
    expect([...a]).toEqual([1, 2]);
    expect([...b]).toEqual([1, 2, 3]);
    expect([...dropped]).toEqual([1, 2, 3, 4, 5]);
    expect([...c]).toEqual([1, 2, 3, 9]);
    expect(c.last()).toBe(9);
    expect(a.at(2)).toBeUndefined();
    expect(c.slice(2)).toEqual([3, 9]);
    expect(c.tail(10)).toEqual([1, 2, 3, 9]);
    expect(Object.isFrozen(c.slice())).toBe(true);
    expect(a.append([])).toBe(a);
  });
});

describe('shared id set', () => {
  it('keeps ids of discarded or sibling steps invisible to every other state', () => {
    const base = SharedIdSet.empty();
    const w1 = base.fork();
    w1.add('a');
    w1.add('b');
    const s1 = w1.freeze();
    const thrownAway = s1.fork();
    thrownAway.add('x');
    const w2 = s1.fork();
    expect(w2.has('x')).toBe(false);
    w2.add('c');
    const s2 = w2.freeze();
    expect(['a', 'b', 'c', 'x'].map((id) => s2.has(id))).toEqual([true, true, true, false]);
    expect(base.has('a')).toBe(false);
    expect(s1.has('c')).toBe(false);
    const sibling = s1.fork();
    sibling.add('x');
    expect(sibling.freeze().has('x')).toBe(true);
    expect(s2.has('x')).toBe(false);
    expect(s2.size).toBe(3);
  });
});
