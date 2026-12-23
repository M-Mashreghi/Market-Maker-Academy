import { describe, expect, it } from 'vitest';
import { clockText, timerAnnouncement } from './timerAnnouncement';

describe('timer announcements (TASK-5.3.5)', () => {
  it('announces whole minutes, 30 s, 10 s and time up, and nothing else', () => {
    const said: string[] = [];
    for (let s = 180; s > 0; s -= 1) {
      const a = timerAnnouncement(s, s - 1);
      if (a !== null) said.push(`${s - 1}: ${a}`);
    }
    expect(said).toEqual(['120: 2 minutes left.', '60: 1 minute left.', '30: 30 seconds left.', '10: 10 seconds left.', '0: Time is up.']);
  });

  it('a jump across several marks announces the lowest one; no change or a rise says nothing', () => {
    expect(timerAnnouncement(200, 50)).toBe('1 minute left.');
    expect(timerAnnouncement(40, 5)).toBe('10 seconds left.');
    expect(timerAnnouncement(12, -3)).toBe('Time is up.');
    expect(timerAnnouncement(50, 50)).toBeNull();
    expect(timerAnnouncement(50, 70)).toBeNull();
    expect(timerAnnouncement(Number.NaN, 5)).toBeNull();
  });

  it('formats a clock', () => {
    expect(clockText(125)).toBe('2:05');
    expect(clockText(0.2)).toBe('0:01');
    expect(clockText(-4)).toBe('0:00');
  });
});
