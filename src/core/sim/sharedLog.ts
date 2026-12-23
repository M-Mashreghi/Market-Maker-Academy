/**
 * Append-only structures shared between successive immutable run states.
 *
 * Every engine step returns a new frozen state. Copying the whole event log
 * (or the set of used order ids) into each new state made every step cost
 * time in proportion to the run so far, so long runs slowed down step by step
 * (docs/PERFORMANCE.md). Here a state holds a shared backing store plus its
 * own length: it sees only the first `length` items. Appending from the
 * newest state extends the store in place; appending from an older state (a
 * branch, such as a step the caller drops) first copies its own prefix, so no
 * state ever sees another branch's items. Pure and deterministic: no clocks,
 * no randomness, and results are identical to copying.
 */
export class SharedLog<T> {
  private constructor(
    private readonly store: T[],
    readonly length: number,
  ) {}

  static empty<T>(): SharedLog<T> {
    return new SharedLog<T>([], 0);
  }

  /** A log with `add` after this one's items. This log is unchanged. */
  append(add: readonly T[]): SharedLog<T> {
    if (add.length === 0) return this;
    const store = this.store.length === this.length ? this.store : this.store.slice(0, this.length);
    for (const item of add) store.push(item);
    return new SharedLog(store, this.length + add.length);
  }

  at(index: number): T | undefined {
    return index >= 0 && index < this.length ? this.store[index] : undefined;
  }

  last(): T | undefined {
    return this.at(this.length - 1);
  }

  private whole: readonly T[] | null = null;

  /** A frozen copy of items `from` (default 0) up to this log's length. The whole log is copied once per log and reused. */
  slice(from = 0): readonly T[] {
    if (from <= 0) return (this.whole ??= Object.freeze(this.store.slice(0, this.length)));
    return Object.freeze(this.store.slice(from, this.length));
  }

  /** The last `count` items, frozen. */
  tail(count: number): readonly T[] {
    return this.slice(this.length - count);
  }

  *[Symbol.iterator](): IterableIterator<T> {
    for (let i = 0; i < this.length; i += 1) yield this.store[i] as T;
  }
}

/**
 * A set of strings with the same sharing rule. `fork` gives a mutable working
 * copy for one step; `freeze` turns it back into a state's view. A working
 * copy that is thrown away leaves extra entries in the shared store, which no
 * state can see (each entry records when it was added).
 */
export class SharedIdSet {
  private constructor(
    private readonly store: Map<string, number>,
    private readonly count: { value: number },
    readonly size: number,
  ) {}

  static empty(): SharedIdSet {
    return new SharedIdSet(new Map(), { value: 0 }, 0);
  }

  has(id: string): boolean {
    const index = this.store.get(id);
    return index !== undefined && index < this.size;
  }

  fork(): WorkingIdSet {
    return new WorkingIdSet(this.store, this.count, this.size);
  }

  /** @internal Used by WorkingIdSet only. */
  static of(store: Map<string, number>, count: { value: number }, size: number): SharedIdSet {
    return new SharedIdSet(store, count, size);
  }
}

export class WorkingIdSet {
  private copied = false;

  constructor(
    private store: Map<string, number>,
    private count: { value: number },
    private size: number,
  ) {}

  has(id: string): boolean {
    const index = this.store.get(id);
    return index !== undefined && index < this.size;
  }

  add(id: string): void {
    if (this.has(id)) return;
    // Only the newest state may extend the shared store; anything else copies its own entries first.
    if (!this.copied && this.count.value !== this.size) {
      const own = new Map<string, number>();
      for (const [key, index] of this.store) if (index < this.size) own.set(key, index);
      this.store = own;
      this.count = { value: this.size };
    }
    this.copied = true;
    this.store.set(id, this.size);
    this.size += 1;
    this.count.value = this.size;
  }

  freeze(): SharedIdSet {
    return SharedIdSet.of(this.store, this.count, this.size);
  }
}
