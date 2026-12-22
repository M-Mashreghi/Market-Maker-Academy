import { useEffect, type RefObject } from 'react';
import type { ProgressStore } from '../../content/progress';

export type ObserverFactory = (callback: IntersectionObserverCallback) => Pick<IntersectionObserver, 'observe' | 'disconnect'>;

const browserObserver: ObserverFactory | null =
  typeof IntersectionObserver === 'undefined' ? null : (callback) => new IntersectionObserver(callback, { rootMargin: '0px 0px -30% 0px' });

/**
 * Marks a lesson section as read once it has been on screen. Uses
 * IntersectionObserver (no scroll handlers); where it does not exist, progress
 * is simply not tracked rather than guessed.
 */
export function useReadingProgress(root: RefObject<HTMLElement | null>, lessonId: string, store: ProgressStore, observerFactory: ObserverFactory | null = browserObserver): void {
  useEffect(() => {
    const element = root.current;
    if (element === null || observerFactory === null) return undefined;
    const sections = [...element.querySelectorAll<HTMLElement>('[data-section-index]')];
    const observer = observerFactory((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) store.markSeen(lessonId, Number((entry.target as HTMLElement).dataset.sectionIndex), sections.length);
      }
    });
    for (const s of sections) observer.observe(s);
    return () => observer.disconnect();
  }, [root, lessonId, store, observerFactory]);
}
