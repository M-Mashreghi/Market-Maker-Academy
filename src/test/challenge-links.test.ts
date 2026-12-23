import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { matchRoute } from '../app/routes';
import { challengeCode, decodeChallengeCode } from '../features/daily/challengeCode';
import { dailyChallenge, dailyDayOfRun } from '../features/daily/daily';
import { GAME_MODES } from '../features/play/modes';

/**
 * TASK-7.6.3: challenge links stay valid across rebuilds. The fixture pins
 * links made by an earlier build (regenerate only by adding entries, with
 * UPDATE_GOLDEN=1); each must still open as the same run, daily day included.
 */
const FILE = join(process.cwd(), 'src/test/challenge-links.json');
interface Pinned {
  readonly link: string;
  readonly runId: string;
  readonly dailyDay: string | null;
}

function current(): Pinned[] {
  const days = ['2026-01-01', '2026-12-24', '2027-06-15', '2030-02-28', '2099-12-31'];
  const daily = days.map((d) => {
    const c = dailyChallenge(d);
    if (!c.ok) throw new Error(c.message);
    return { code: challengeCode(c.challenge.mode.id, c.challenge.scenarioVersion, c.challenge.seed), runId: c.challenge.runId, dailyDay: d };
  });
  const free = GAME_MODES.map((m) => ({ code: challengeCode(m.id, m.scenario.version, '00010f10ffab'), runId: `${m.id}-00010f10ffab`, dailyDay: null }));
  return [...daily, ...free].map((x) => ({ link: `https://example.invalid/app/#/challenge/${x.code}`, runId: x.runId, dailyDay: x.dailyDay }));
}

describe('challenge links across rebuilds (TASK-7.6.3)', () => {
  it('every pinned link still opens the same run', () => {
    const fixture = JSON.parse(readFileSync(FILE, 'utf8')) as { note: string; links: Pinned[] };
    if (process.env.UPDATE_GOLDEN === '1') {
      const known = new Set(fixture.links.map((l) => l.link));
      writeFileSync(FILE, `${JSON.stringify({ ...fixture, links: [...fixture.links, ...current().filter((l) => !known.has(l.link))] }, null, 2)}\n`);
      return;
    }
    expect(fixture.links.length).toBeGreaterThanOrEqual(15);
    for (const pinned of fixture.links) {
      const hash = pinned.link.slice(pinned.link.indexOf('#'));
      const match = matchRoute(hash);
      expect(match?.route.id).toBe('challenge');
      const decoded = decodeChallengeCode(match?.params.code);
      if (!decoded.ok) throw new Error(`${pinned.link}: ${decoded.message}`);
      expect(decoded.challenge.runId).toBe(pinned.runId);
      expect(decoded.challenge.sameVersion).toBe(true);
      expect(dailyDayOfRun(decoded.challenge.runId)).toBe(pinned.dailyDay);
    }
  });
});
