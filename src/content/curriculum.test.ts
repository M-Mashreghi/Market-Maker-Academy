/**
 * Math review for the shipped lessons (TASK-3.2): every number in a worked
 * example or an answer key is recomputed here by the same code the labs use.
 */
import { describe, expect, it } from 'vitest';
import { expectedValue, FAIR_DIE, formatFraction } from '../features/academy/labs/expectedValue';
import { traceMarketOrder } from '../features/academy/labs/orderTrace';
import { PLAYABLE_SCENARIO_IDS } from '../features/play/modes';
import { SHIPPED_ACADEMY } from './content';
import type { Lesson } from './schema';

if (!SHIPPED_ACADEMY.ok) throw new Error(SHIPPED_ACADEMY.problems.join('\n'));
const academy = SHIPPED_ACADEMY.value;
const lesson = (id: string) => academy.lessons.find((l) => l.id === id) as Lesson;
const textOf = (id: string) => lesson(id).blocks.map((b) => b.text).join('\n');
const answerOf = (qid: string) => {
  const q = academy.questions.get(qid);
  return q?.options.find((o) => q.correctIds.includes(o.id))?.text;
};
const n = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 });
const ev = (faces: Parameters<typeof expectedValue>[0]) => {
  const r = expectedValue(faces);
  if (!r.ok) throw new Error(r.message);
  return formatFraction(r.numerator, r.denominator);
};

describe('levels 1 and 2', () => {
  it('ship six lessons in order, each with a lab, a playable practice game and a check question', () => {
    expect(academy.lessons.slice(0, 6).map((l) => l.id)).toEqual(['L01', 'L02', 'L03', 'L04', 'L05', 'L06']);
    for (const l of academy.lessons.slice(0, 6)) {
      expect(l.blocks.some((b) => b.kind === 'lab'), l.id).toBe(true);
      expect(PLAYABLE_SCENARIO_IDS.has(l.practice.scenarioId), l.id).toBe(true);
      expect(l.checkQuestionIds.length, l.id).toBeGreaterThan(0);
    }
    const questions = [...academy.questions.values()].filter((q) => ['L01', 'L02', 'L03', 'L04', 'L05', 'L06'].includes(q.lessonId));
    expect(questions.length).toBeGreaterThanOrEqual(6);
  });

  it('L01: spread and midprice of 9,995 / 10,005', () => {
    expect(textOf('L01')).toContain(`spread = 10,005 - 9,995 = **${10_005 - 9_995} ticks**`);
    expect(textOf('L01')).toContain(`mid = (9,995 + 10,005) / 2 = **${n((9_995 + 10_005) / 2)} ticks**`);
    expect(answerOf('Q001')).toBe('$0.10');
  });

  it('L02: a market buy pays the ask, a market sell receives the bid, the round trip costs the spread', () => {
    const buy = traceMarketOrder('buy', 1).fills[0]?.priceTicks ?? 0;
    const sell = traceMarketOrder('sell', 1).fills[0]?.priceTicks ?? 0;
    expect([buy, sell]).toEqual([10_002, 9_998]);
    expect(textOf('L02')).toContain(`pays **${n(buy)}**`);
    expect(textOf('L02')).toContain(`receiving **${n(sell)}**`);
    expect(textOf('L02')).toContain(`= **${buy - sell} ticks**`);
    expect(answerOf('Q002')).toBe(`${n(buy)} ticks`);
  });

  it('L03: a buy of 8 through the lesson book', () => {
    const t = traceMarketOrder('buy', 8);
    for (const f of t.fills) expect(textOf('L03')).toContain(`${f.quantity} at ${n(f.priceTicks)} = ${n(f.quantity * f.priceTicks)} ticks`);
    expect(textOf('L03')).toContain(`Total ${n(t.totalTicks)} ticks for ${t.filled} units, an average of **${n(t.totalTicks / t.filled)}** ticks: ${n(t.totalTicks / t.filled - t.bestTicks)} ticks per unit worse`);
    expect(answerOf('Q003')).toBe(`${t.fills.at(-1)?.quantity} unit`);
    expect(answerOf('Q007')).toBe(`${n(t.totalTicks / t.filled)} ticks`);
  });

  it('L04: 10 times the face is worth 35; 60 on a six is worth 10', () => {
    const tenTimes = ev(FAIR_DIE.map((f) => ({ ...f, payoff: 10 * f.payoff })));
    const sixOnly = ev(FAIR_DIE.map((f) => ({ ...f, payoff: f.payoff === 6 ? 60 : 0 })));
    expect(textOf('L04')).toContain(`= 210 / 6 = **${tenTimes} ticks**`);
    expect(textOf('L04')).toContain(`EV = 60 x 1/6 = **${sixOnly} ticks**`);
    expect(answerOf('Q004')).toBe(`${tenTimes} ticks`);
  });

  it('L05: told the roll is even, 60 on a six is worth 20 and the face is 4', () => {
    const even = (f: (typeof FAIR_DIE)[number]) => f.payoff % 2 === 0;
    const sixOnly = ev(FAIR_DIE.map((f) => ({ ...f, payoff: f.payoff === 6 ? 60 : 0, included: even(f) })));
    const face = ev(FAIR_DIE.map((f) => ({ ...f, included: even(f) })));
    expect(textOf('L05')).toContain(`New expected value = 60 x 1/3 = **${sixOnly} ticks**`);
    expect(textOf('L05')).toContain(`(2 + 4 + 6) / 3 = **${face}**`);
    expect(textOf('L05')).toContain(`expects to gain ${Number(sixOnly) - 11}`);
    expect(answerOf('Q005')).toBe(`${sixOnly} ticks`);
  });

  it('L06: the loss bound and the wide spread in the example', () => {
    expect(textOf('L06')).toContain(`lose up to ${10_010 - 10_001} ticks per unit`);
    expect(textOf('L06')).toContain(`pay a ${10_010 - 9_990}-tick spread`);
  });
});
