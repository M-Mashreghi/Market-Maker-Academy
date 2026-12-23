import { afterAll, describe, expect, it } from 'vitest';
import { dailyChallenge, utcDayOf } from '../features/daily/daily';

/**
 * TASK-7.6.2: the challenge depends only on the UTC day, never on the device's
 * time zone. Node applies a changed TZ at run time, so local calendar dates
 * really differ between these zones while the challenge must not.
 */
const ZONES = ['UTC', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Tehran', 'America/St_Johns', 'Asia/Kathmandu', 'Australia/Lord_Howe'];
const before = process.env.TZ;
afterAll(() => {
  if (before === undefined) delete process.env.TZ;
  else process.env.TZ = before;
});

const at = (iso: string) => Date.parse(iso);
const INSTANTS = ['2026-12-24T00:00:00.000Z', '2026-12-23T23:59:59.999Z', '2026-12-24T23:59:59.999Z', '2026-12-25T00:00:00.000Z', '2028-02-29T12:00:00.000Z', '2026-03-29T01:30:00.000Z', '2026-10-25T00:59:59.999Z'];

describe('daily challenge across time zones and midnight UTC (TASK-7.6.2)', () => {
  it('gives the same UTC day and challenge in every time zone, while local dates differ', () => {
    const seen = new Map<string, string>();
    const localDates = new Set<number>();
    for (const zone of ZONES) {
      process.env.TZ = zone;
      for (const iso of INSTANTS) {
        const day = utcDayOf(at(iso));
        const c = dailyChallenge(day);
        const key = `${day} ${c.ok ? c.challenge.runId : c.message}`;
        const first = seen.get(iso);
        if (first === undefined) seen.set(iso, key);
        else expect(key).toBe(first);
      }
      localDates.add(new Date(at('2026-12-24T00:00:00.000Z')).getDate());
    }
    // The zones really were applied: local calendar dates around midnight UTC disagree.
    expect(localDates.size).toBeGreaterThan(1);
    expect([...seen.values()].map((v) => v.slice(0, 10))).toEqual(['2026-12-24', '2026-12-23', '2026-12-24', '2026-12-25', '2028-02-29', '2026-03-29', '2026-10-25']);
  });

  it('switches challenge exactly at 00:00:00.000 UTC', () => {
    const last = dailyChallenge(utcDayOf(at('2026-12-24T23:59:59.999Z')));
    const next = dailyChallenge(utcDayOf(at('2026-12-25T00:00:00.000Z')));
    expect(last.ok && next.ok && last.challenge.id !== next.challenge.id).toBe(true);
    expect(last.ok && last.challenge.closesAtMs).toBe(at('2026-12-25T00:00:00.000Z'));
  });
});
