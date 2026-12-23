import { describe, expect, it } from 'vitest';
import { matchRoute } from '../../app/routes';
import { deriveStream, nextIntBelow, type PrngState } from '../../core/engine/prng';
import { GAME_MODES } from '../play/modes';
import { challengeCode, challengeLink, decodeChallengeCode, MAX_CHALLENGE_CODE_LENGTH } from './challengeCode';
import { dailyChallenge } from './daily';

describe('challenge codes (TASK-7.2)', () => {
  it('encodes a market compactly and decodes it back, for every scenario (7.2.1)', () => {
    for (const m of GAME_MODES) {
      const code = challengeCode(m.id, m.scenario.version, 'abcdefgh12345678abcdefgh12345678');
      expect(code.length).toBeLessThanOrEqual(MAX_CHALLENGE_CODE_LENGTH);
      const d = decodeChallengeCode(code);
      expect(d).toMatchObject({ ok: true, challenge: { scenarioVersion: m.scenario.version, seed: 'abcdefgh12345678abcdefgh12345678', runId: `${m.id}-abcdefgh12345678abcdefgh12345678`, sameVersion: true } });
    }
    // Pinned: the code of the classic test market.
    expect(challengeCode('classic', 2, '00010f10ffab')).toMatch(/^c1_classic_2_00010f10ffab_[0-9a-f]{6}$/);
    expect(challengeCode('classic', 2, '00010f10ffab')).toBe(challengeCode('classic', 2, '00010f10ffab'));
    expect(() => challengeCode('Classic', 2, '00010f10ffab')).toThrow();
    expect(() => challengeCode('classic', 0, '00010f10ffab')).toThrow();
    expect(() => challengeCode('classic', 2, 'short')).toThrow();
  });

  it('refuses mistyped, changed, unknown, future-version and oversize codes with a reason (7.2.2)', () => {
    const good = challengeCode('classic', 2, '00010f10ffab');
    const why = (c: unknown) => {
      const d = decodeChallengeCode(c);
      return d.ok ? 'ok' : d.message;
    };
    expect(why(good.replace('00010f10ffab', '00010f10ffac'))).toMatch(/check digits do not match/);
    expect(why(good.replace('c1_', 'c2_'))).toMatch(/challenge code version 2/);
    expect(why(good.slice(0, -1))).toMatch(/not a challenge code/);
    expect(why(`c1_nosuch_1_00010f10ffab_${'0'.repeat(6)}`)).toMatch(/check digits/);
    const unknown = challengeCode('nosuch', 1, '00010f10ffab');
    expect(why(unknown)).toBe('This code names a scenario that is not in this app (nosuch).');
    expect(why('x'.repeat(65))).toMatch(/at most 64/);
    expect(why('')).toBe('There is no challenge code.');
    expect(why(null)).toBe('There is no challenge code.');
    const old = decodeChallengeCode(challengeCode('classic', 1, '00010f10ffab'));
    expect(old.ok && old.challenge.sameVersion).toBe(false);
  });

  it('never throws on random input (7.2.2)', () => {
    const s = deriveStream('challenge-fuzz', 'codes');
    if (!s.ok) throw new Error('stream');
    let state: PrngState = s.value;
    const chars = 'c1_abcxyz0123456789-.%/#?f';
    const good = challengeCode('classic', 2, '00010f10ffab');
    for (let n = 0; n < 2_000; n += 1) {
      const d1 = nextIntBelow(state, 3);
      state = d1.state;
      let text = '';
      if (d1.value === 0) {
        const len = nextIntBelow(state, 80);
        state = len.state;
        for (let i = 0; i < len.value; i += 1) {
          const c = nextIntBelow(state, chars.length);
          state = c.state;
          text += chars[c.value] ?? '';
        }
      } else {
        const at = nextIntBelow(state, good.length);
        const c = nextIntBelow(at.state, chars.length);
        state = c.state;
        text = good.slice(0, at.value) + (chars[c.value] ?? '') + good.slice(at.value + d1.value);
      }
      expect(() => decodeChallengeCode(text)).not.toThrow();
      const d = decodeChallengeCode(text);
      if (d.ok) expect(text).toBe(good);
    }
  });

  it('builds a hash link that the router opens on any static host, such as GitHub Pages (7.2.3)', () => {
    const daily = dailyChallenge('2026-12-24');
    if (!daily.ok) throw new Error(daily.message);
    const code = challengeCode(daily.challenge.mode.id, daily.challenge.scenarioVersion, daily.challenge.seed);
    const link = challengeLink('https://example.github.io/market-maker-academy/', code);
    expect(link).toBe(`https://example.github.io/market-maker-academy/#/challenge/${code}`);
    expect(challengeLink('https://example.github.io/app/#/daily', code)).toBe(`https://example.github.io/app/#/challenge/${code}`);
    const match = matchRoute(link.slice(link.indexOf('#')));
    expect(match?.route.id).toBe('challenge');
    expect(match?.params.code).toBe(code);
  });
});
