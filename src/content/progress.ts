/**
 * Learning progress (TASK-3.1.3, TASK-3.6): sections read per lesson, check
 * question attempts, and the saved record format. Progress lives in this
 * browser only (IndexedDB, else memory for the tab) and is never sent anywhere.
 */
import { memoryBackend, openBestBackend, type StorageBackend } from '../storage/backend';

export interface LessonProgress {
  /** Indexes of lesson sections the reader has scrolled to. */
  readonly seen: readonly number[];
  readonly sectionCount: number;
  /** Set once every section was read; kept when a later version changes the lesson. */
  readonly completed: boolean;
}

export interface AttemptRecord {
  readonly attempts: number;
  readonly correct: number;
  readonly lastCorrect: boolean;
}

/** Submitted quizzes (TASK-5.3): scores are whole percentages, 0 to 100. */
export interface QuizRecord {
  readonly attempts: number;
  readonly bestPercent: number;
  readonly lastPercent: number;
}

/** The saved record, format version 1 (docs/DATA_CONTRACTS.md). `quizzes` is an additive field; records without it read as no quizzes. */
export interface ProgressRecord {
  readonly schemaVersion: 1;
  readonly lessons: Readonly<Record<string, LessonProgress>>;
  readonly attempts: Readonly<Record<string, AttemptRecord>>;
  readonly quizzes: Readonly<Record<string, QuizRecord>>;
}

export type LessonStatus = 'not_started' | 'in_progress' | 'read';

/**
 * Where progress is kept: 'loading' until the saved record is read; 'saved'
 * in IndexedDB; 'memory' when the browser refuses storage; 'unreadable' when
 * the saved record is damaged or from a newer app (it is left untouched).
 */
export type StorageState = 'loading' | 'saved' | 'memory' | 'unreadable';

export interface ProgressStore {
  get(lessonId: string): LessonProgress | null;
  markSeen(lessonId: string, sectionIndex: number, sectionCount: number): void;
  attemptsOf(questionId: string): AttemptRecord | null;
  recordAttempt(questionId: string, correct: boolean): void;
  quizOf(quizId: string): QuizRecord | null;
  /** Record one submitted quiz; `percent` is clamped and rounded to 0..100. */
  recordQuiz(quizId: string, percent: number): void;
  /** Deletes every learning record, in memory and in the browser. */
  reset(): Promise<void>;
  /** Replaces every learning record with a validated one (restore from a backup, TASK-7.6.6). */
  restore(next: ProgressRecord): Promise<void>;
  snapshot(): ProgressRecord;
  storage(): StorageState;
  /** Resolves once the saved record has been read (or found missing). */
  readonly ready: Promise<void>;
  subscribe(listener: () => void): () => void;
  /** Changes whenever anything changes (for useSyncExternalStore). */
  version(): number;
}

export const PROGRESS_KEY = 'progress';
export const EMPTY_PROGRESS: ProgressRecord = Object.freeze({ schemaVersion: 1, lessons: Object.freeze({}), attempts: Object.freeze({}), quizzes: Object.freeze({}) });
const QUIZ_ID = /^[a-z][a-z0-9-]{1,31}$/;

export function statusOf(progress: LessonProgress | null): LessonStatus {
  if (progress === null) return 'not_started';
  if (progress.completed || (progress.sectionCount > 0 && progress.seen.length >= progress.sectionCount)) return 'read';
  return progress.seen.length === 0 ? 'not_started' : 'in_progress';
}

export const STATUS_LABEL: Readonly<Record<LessonStatus, string>> = { not_started: 'Not started', in_progress: 'In progress', read: 'Read' };

const ID = /^[A-Z][0-9]{2,3}$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max;

/**
 * Validates a saved or imported record. Returns null for anything that is not
 * a complete, consistent version 1 record (bounded: 500 lessons, 5,000
 * questions, 200 sections, 1,000,000 attempts).
 */
export function parseProgress(raw: unknown): ProgressRecord | null {
  if (!isObj(raw) || raw.schemaVersion !== 1 || !isObj(raw.lessons) || !isObj(raw.attempts)) return null;
  const rawQuizzes = raw.quizzes ?? {};
  if (!isObj(rawQuizzes) || Object.keys(rawQuizzes).length > 200) return null;
  const lessonEntries = Object.entries(raw.lessons);
  const attemptEntries = Object.entries(raw.attempts);
  if (lessonEntries.length > 500 || attemptEntries.length > 5_000) return null;
  const lessons: Record<string, LessonProgress> = {};
  for (const [id, v] of lessonEntries) {
    if (!ID.test(id) || !isObj(v) || !count(v.sectionCount, 200) || typeof v.completed !== 'boolean' || !Array.isArray(v.seen)) return null;
    const sections = v.sectionCount;
    if (v.seen.length > sections || !v.seen.every((i) => count(i, sections - 1))) return null;
    const seen = [...new Set(v.seen as number[])].sort((a, b) => a - b);
    lessons[id] = Object.freeze({ seen: Object.freeze(seen), sectionCount: sections, completed: v.completed });
  }
  const attempts: Record<string, AttemptRecord> = {};
  for (const [id, v] of attemptEntries) {
    if (!ID.test(id) || !isObj(v) || !count(v.attempts, 1_000_000) || !count(v.correct, 1_000_000) || typeof v.lastCorrect !== 'boolean') return null;
    if (v.attempts < 1 || v.correct > v.attempts || (v.lastCorrect && v.correct === 0)) return null;
    attempts[id] = Object.freeze({ attempts: v.attempts, correct: v.correct, lastCorrect: v.lastCorrect });
  }
  const quizzes: Record<string, QuizRecord> = {};
  for (const [id, v] of Object.entries(rawQuizzes)) {
    if (!QUIZ_ID.test(id) || !isObj(v) || !count(v.attempts, 1_000_000) || v.attempts < 1 || !count(v.bestPercent, 100) || !count(v.lastPercent, 100) || v.lastPercent > v.bestPercent) return null;
    quizzes[id] = Object.freeze({ attempts: v.attempts, bestPercent: v.bestPercent, lastPercent: v.lastPercent });
  }
  return Object.freeze({ schemaVersion: 1, lessons: Object.freeze(lessons), attempts: Object.freeze(attempts), quizzes: Object.freeze(quizzes) });
}

function mergeLessons(a: LessonProgress | undefined, b: LessonProgress): LessonProgress {
  if (a === undefined) return b;
  const same = a.sectionCount === b.sectionCount;
  return Object.freeze({
    seen: Object.freeze(same ? [...new Set([...a.seen, ...b.seen])].sort((x, y) => x - y) : b.seen),
    sectionCount: b.sectionCount,
    completed: a.completed || b.completed,
  });
}

export interface ProgressStoreOptions {
  /** Where to save. Default: IndexedDB if the browser allows it, else memory. */
  readonly backend?: Promise<StorageBackend> | StorageBackend;
}

export function createProgressStore(options: ProgressStoreOptions = {}): ProgressStore {
  let record: ProgressRecord = EMPTY_PROGRESS;
  let state: StorageState = 'loading';
  let backend: StorageBackend | null = null;
  let version = 0;
  let writes: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();
  const changed = () => {
    version += 1;
    for (const l of listeners) l();
  };
  const persist = () => {
    const b = backend;
    if (b === null || state === 'unreadable') return;
    const value = record;
    writes = writes.then(() => b.set(PROGRESS_KEY, value)).catch(() => {
      state = 'memory';
      changed();
    });
  };
  const update = (next: ProgressRecord) => {
    record = next;
    changed();
    persist();
  };

  const ready = (async () => {
    const b = await Promise.resolve(options.backend ?? openBestBackend()).catch(() => memoryBackend());
    let saved: unknown;
    try {
      saved = await b.get(PROGRESS_KEY);
    } catch {
      saved = undefined;
    }
    backend = b;
    const parsed = saved === undefined ? EMPTY_PROGRESS : parseProgress(saved);
    if (parsed === null) {
      state = 'unreadable';
    } else {
      // Anything recorded while the saved record was loading is merged in.
      const lessons: Record<string, LessonProgress> = { ...parsed.lessons };
      for (const [id, p] of Object.entries(record.lessons)) lessons[id] = mergeLessons(lessons[id], p);
      const attempts: Record<string, AttemptRecord> = { ...parsed.attempts };
      for (const [id, a] of Object.entries(record.attempts)) {
        const before = attempts[id];
        attempts[id] = before === undefined ? a : { attempts: before.attempts + a.attempts, correct: before.correct + a.correct, lastCorrect: a.lastCorrect };
      }
      const quizzes: Record<string, QuizRecord> = { ...parsed.quizzes };
      for (const [id, q] of Object.entries(record.quizzes)) {
        const before = quizzes[id];
        quizzes[id] = before === undefined ? q : { attempts: before.attempts + q.attempts, bestPercent: Math.max(before.bestPercent, q.bestPercent), lastPercent: q.lastPercent };
      }
      record = { schemaVersion: 1, lessons, attempts, quizzes };
      state = b.kind === 'indexeddb' ? 'saved' : 'memory';
      if (version > 0) persist();
    }
    changed();
  })();

  return {
    get: (id) => record.lessons[id] ?? null,
    markSeen(id, index, sections) {
      if (!Number.isSafeInteger(index) || !Number.isSafeInteger(sections) || index < 0 || index >= sections || sections > 200) return;
      const before = record.lessons[id];
      if (before?.seen.includes(index) && before.sectionCount === sections) return;
      // A lesson whose section count changed (a newer version) restarts its
      // reading marks but keeps "completed".
      const seen = [...new Set([...(before?.sectionCount === sections ? before.seen : []), index])].sort((a, b) => a - b);
      const lesson = Object.freeze({ seen: Object.freeze(seen), sectionCount: sections, completed: (before?.completed ?? false) || seen.length === sections });
      update({ ...record, lessons: { ...record.lessons, [id]: lesson } });
    },
    attemptsOf: (id) => record.attempts[id] ?? null,
    recordAttempt(id, correct) {
      if (!ID.test(id)) return;
      const before = record.attempts[id];
      const next = { attempts: (before?.attempts ?? 0) + 1, correct: (before?.correct ?? 0) + (correct ? 1 : 0), lastCorrect: correct };
      update({ ...record, attempts: { ...record.attempts, [id]: next } });
    },
    quizOf: (id) => record.quizzes[id] ?? null,
    recordQuiz(id, percent) {
      if (!QUIZ_ID.test(id) || !Number.isFinite(percent)) return;
      const p = Math.max(0, Math.min(100, Math.round(percent)));
      const before = record.quizzes[id];
      const next = { attempts: (before?.attempts ?? 0) + 1, bestPercent: Math.max(before?.bestPercent ?? 0, p), lastPercent: p };
      update({ ...record, quizzes: { ...record.quizzes, [id]: Object.freeze(next) } });
    },
    async reset() {
      record = EMPTY_PROGRESS;
      await writes;
      if (backend !== null) {
        try {
          await backend.delete(PROGRESS_KEY);
          if (state === 'unreadable') state = backend.kind === 'indexeddb' ? 'saved' : 'memory';
        } catch {
          state = 'memory';
        }
      }
      changed();
    },
    async restore(next) {
      const valid = parseProgress(next);
      if (valid === null) throw new Error('Not a valid progress record.');
      await writes;
      if (state === 'unreadable' && backend !== null) state = backend.kind === 'indexeddb' ? 'saved' : 'memory';
      update(valid);
      await writes;
    },
    snapshot: () => record,
    storage: () => state,
    ready,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    version: () => version,
  };
}

/** In-memory store, for tests and fixtures. */
export function createMemoryProgress(): ProgressStore {
  return createProgressStore({ backend: memoryBackend() });
}

let shared: ProgressStore | null = null;
/** The app's progress store, opened on first use. */
export function appProgress(): ProgressStore {
  shared ??= createProgressStore();
  return shared;
}
