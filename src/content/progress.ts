/**
 * Lesson reading progress (TASK-3.1.3). The store interface is what lessons
 * use; this module provides an in-memory store for the current tab. Saving it
 * in the browser (localStorage, with a schema and migration) is TASK-3.6.
 */

export interface LessonProgress {
  /** Indexes of lesson sections the reader has scrolled to. */
  readonly seen: readonly number[];
  readonly sectionCount: number;
}

export type LessonStatus = 'not_started' | 'in_progress' | 'read';

export interface ProgressStore {
  get(lessonId: string): LessonProgress | null;
  markSeen(lessonId: string, sectionIndex: number, sectionCount: number): void;
  subscribe(listener: () => void): () => void;
  /** Changes whenever any progress changes (for useSyncExternalStore). */
  version(): number;
}

export function statusOf(progress: LessonProgress | null): LessonStatus {
  if (progress === null || progress.seen.length === 0) return 'not_started';
  return progress.seen.length >= progress.sectionCount ? 'read' : 'in_progress';
}

export const STATUS_LABEL: Readonly<Record<LessonStatus, string>> = { not_started: 'Not started', in_progress: 'In progress', read: 'Read' };

export function createMemoryProgress(): ProgressStore {
  const lessons = new Map<string, LessonProgress>();
  const listeners = new Set<() => void>();
  let version = 0;
  return {
    get: (id) => lessons.get(id) ?? null,
    markSeen(id, index, count) {
      if (!Number.isSafeInteger(index) || !Number.isSafeInteger(count) || index < 0 || index >= count) return;
      const before = lessons.get(id);
      if (before?.seen.includes(index) && before.sectionCount === count) return;
      const seen = [...new Set([...(before?.sectionCount === count ? before.seen : []), index])].sort((a, b) => a - b);
      lessons.set(id, Object.freeze({ seen: Object.freeze(seen), sectionCount: count }));
      version += 1;
      for (const l of listeners) l();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    version: () => version,
  };
}

/** Progress for this browser tab. */
export const tabProgress: ProgressStore = createMemoryProgress();
