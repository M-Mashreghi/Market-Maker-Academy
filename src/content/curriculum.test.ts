/**
 * Math review for the shipped lessons (TASK-3.2): every number in a worked
 * example or an answer key is recomputed here by the same code the labs use.
 */
import { describe, expect, it } from 'vitest';
import { expectedValue, FAIR_DIE, formatFraction } from '../features/academy/labs/expectedValue';
import { runSandbox } from '../features/academy/labs/MarketSandboxLab';
import { queueOrders, traceMarketOrder, traceOrder } from '../features/academy/labs/orderTrace';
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

describe('levels 3 and 4', () => {
  it('ship six more lessons in order, each with a lab, a playable practice game and a check question', () => {
    expect(academy.lessons.slice(6, 12).map((l) => l.id)).toEqual(['L07', 'L08', 'L09', 'L10', 'L11', 'L12']);
    for (const l of academy.lessons.slice(6, 12)) {
      expect(l.blocks.some((b) => b.kind === 'lab'), l.id).toBe(true);
      expect(PLAYABLE_SCENARIO_IDS.has(l.practice.scenarioId), l.id).toBe(true);
      expect(l.checkQuestionIds.length, l.id).toBeGreaterThan(0);
    }
  });

  it('L07: capture is ask minus bid, and on the lab seed the narrow quote fills while the wide one does not', () => {
    expect(textOf('L07')).toContain(`10,002 - 9,998 = **${10_002 - 9_998} ticks**`);
    expect(textOf('L07')).toContain(`earns only **${10_001 - 9_999} ticks**`);
    expect(answerOf('Q008')).toBe(`${10_002 - 9_998} ticks`);
    const lab = lesson('L07').blocks.find((b) => b.kind === 'lab');
    if (lab?.kind !== 'lab') throw new Error('L07 lab');
    const params = { scenarioId: lab.params.scenarioId ?? '', seed: lab.params.seed ?? '', runSeconds: lab.params.runSeconds ?? 0 };
    const narrow = runSandbox(params, { bid: lab.params.bidTicks ?? 0, ask: lab.params.askTicks ?? 0, size: 1 });
    const wide = runSandbox(params, { bid: 9_994, ask: 10_006, size: 1 });
    if (!narrow.ok || !wide.ok) throw new Error('sandbox');
    expect(lab.text).toContain('9,994 and 10,006');
    expect(narrow.fills.map((f) => f.side).sort()).toEqual(['bought', 'sold']);
    expect(wide.fills.length).toBeLessThan(narrow.fills.length);
  });

  it('L08: losses and capture scale with size', () => {
    expect(textOf('L08')).toContain(`a loss of **${9_998 - 9_990} ticks**`);
    expect(textOf('L08')).toContain(`5 x 8 = **${5 * (9_998 - 9_990)} ticks**`);
    expect(textOf('L08')).toContain(`5 x 4 = **${5 * (10_002 - 9_998)} ticks**`);
    expect(answerOf('Q009')).toBe(`${5 * (9_998 - 9_990)} ticks`);
  });

  it('L09: a 2-tick skew down keeps the spread and moves the center', () => {
    expect(textOf('L09')).toContain(`10,000 - 9,996 = **${10_000 - 9_996} ticks**`);
    expect(textOf('L09')).toContain(`(9,996 + 10,000) / 2 = **${n((9_996 + 10_000) / 2)}**`);
    expect(answerOf('Q010')).toBe('9,996 to 10,000');
  });

  it('L10 and L12: the linked exercises match the matching engine', () => {
    const l10 = traceOrder({ side: 'buy', quantity: 8, limitTicks: 10_003 });
    expect(l10.fills.map((f) => [f.quantity, f.priceTicks])).toEqual([[3, 10_002], [4, 10_003]]);
    expect(textOf('L10')).toContain(`**${l10.filled} units** in total`);
    expect(textOf('L10')).toContain(`the last **${l10.rested} unit** does not trade`);
    expect(answerOf('Q011')).toBe(`${l10.rested} unit`);
    expect(traceOrder({ side: 'buy', quantity: 8, limitTicks: 10_001 }).filled).toBe(0);
    const l12 = traceOrder({ side: 'buy', quantity: 5, limitTicks: 10_002 });
    expect([l12.filled, l12.rested]).toEqual([3, 2]);
    expect(textOf('L12')).toContain(`**${l12.filled} units** trade at 10,002`);
    expect(textOf('L12')).toContain(`The other **${l12.rested} units** rest as a bid at 10,002`);
    expect(l12.afterCancel.some((r) => r.side === 'buy' && r.priceTicks === 10_002)).toBe(false);
    expect(answerOf('Q013')).toBe(`Long ${l12.filled} units`);
    for (const id of ['L10', 'L12']) {
      const lab = lesson(id).blocks.find((b) => b.kind === 'lab');
      expect(lab?.kind === 'lab' && lab.lab).toBe('order_trace');
    }
  });

  it('L11: the queue fills in arrival order', () => {
    const second = traceOrder({ side: 'buy', quantity: 3 }, queueOrders(false));
    const first = traceOrder({ side: 'buy', quantity: 3 }, queueOrders(true));
    const mine = (t: typeof first) => t.fills.filter((f) => f.owner === 'You').reduce((q, f) => q + f.quantity, 0);
    expect(textOf('L11')).toContain(`The last **${mine(second)} unit** comes from you`);
    expect(textOf('L11')).toContain(`you would have sold **${mine(first)} units**`);
    expect(answerOf('Q012')).toBe(`${mine(second)} unit`);
  });
});

const labsOf = (id: string) => lesson(id).blocks.flatMap((b) => (b.kind === 'lab' ? [b] : []));
const sandbox = (id: string, index = 0, quote: Partial<{ bid: number; ask: number; size: number }> = {}) => {
  const lab = labsOf(id)[index];
  if (lab?.lab !== 'market_sandbox') throw new Error(`${id} lab ${index} is not a sandbox`);
  const p = lab.params;
  return runSandbox({ scenarioId: p.scenarioId ?? '', seed: p.seed ?? '', runSeconds: p.runSeconds ?? 0 }, { bid: p.bidTicks ?? 0, ask: p.askTicks ?? 0, size: p.size ?? 0, ...quote });
};
const ok = (r: ReturnType<typeof runSandbox>) => {
  if (!r.ok) throw new Error(r.message);
  return r;
};

describe('levels 5 and 6', () => {
  it('ship six more lessons in order, each with a lab, a playable practice game and a check question', () => {
    expect(academy.lessons.slice(12, 18).map((l) => l.id)).toEqual(['L13', 'L14', 'L15', 'L16', 'L17', 'L18']);
    for (const l of academy.lessons.slice(12, 18)) {
      expect(labsOf(l.id).length, l.id).toBeGreaterThan(0);
      expect(PLAYABLE_SCENARIO_IDS.has(l.practice.scenarioId), l.id).toBe(true);
      expect(l.checkQuestionIds.length, l.id).toBeGreaterThan(0);
    }
  });

  it('L13: cash, position and equity by hand; the lab result equals the hand computation from its fills', () => {
    const cash = -2 * 9_998 + 10_002;
    expect(textOf('L13')).toContain(`= **${n(cash)} ticks**`);
    expect(textOf('L13')).toContain(`= **+${cash + 10_000} ticks**`);
    expect(answerOf('Q014')).toBe(`+${cash + 10_000} ticks`);
    const r = ok(sandbox('L13'));
    const byHand = r.fills.reduce((c, f) => c + (f.side === 'sold' ? 1 : -1) * f.priceTicks * f.quantity, 0);
    expect(r.cashChangeMinor).toBe(byHand);
    expect(r.tradesValueMinor).toBe(byHand + r.position * r.markTicks);
  });

  it('L14: drawdown of the example path; the lab refuses 16 and accepts 15', () => {
    const path = [0, 12, 20, 5, 9];
    let peak = -Infinity;
    let dd = 0;
    for (const v of path) {
      peak = Math.max(peak, v);
      dd = Math.max(dd, peak - v);
    }
    expect(textOf('L14')).toContain(`20 - 5 = **${dd} ticks**`);
    expect(answerOf('Q015')).toBe(`${dd} ticks`);
    expect(sandbox('L14')).toEqual({ ok: false, message: expect.stringContaining('beyond the scenario limit') });
    expect(sandbox('L14', 0, { size: 15 }).ok).toBe(true);
  });

  it('L15: the lab market really sells 2 at 10,002 early and ends at 10,058', () => {
    const r = ok(sandbox('L15'));
    expect(r.fills.map((f) => [f.side, f.quantity, f.priceTicks])).toEqual([['sold', 2, 10_002]]);
    expect(r.markTicks).toBe(10_058);
    expect(textOf('L15')).toContain(`= **${-(r.markTicks - 10_002) * 2} ticks**`);
    expect(textOf('L15')).toContain(`then lost ${r.markTicks - 10_002}.`);
    expect(r.tradesValueMinor).toBe(-(r.markTicks - 10_002) * 2);
    expect(answerOf('Q016')).toBe(`${-(r.markTicks - 10_002) * 2} ticks`);
  });

  it('L16: the before and after runs match the worked example', () => {
    const before = ok(sandbox('L16', 0));
    const after = ok(sandbox('L16', 1));
    expect(before.fills.map((f) => [f.side, f.quantity, f.priceTicks])).toEqual([['bought', 2, 9_996]]);
    expect(before.markTicks).toBe(10_000);
    expect(textOf('L16')).toContain(`they are worth **+${before.tradesValueMinor} ticks**`);
    expect(after.fills.map((f) => [f.side, f.quantity, f.priceTicks])).toEqual([['bought', 2, 9_996], ['sold', 1, 10_004]]);
    expect(textOf('L16')).toContain(`Cash ${n(after.cashChangeMinor)} plus ${after.position} x ${n(after.markTicks)} gives **${after.tradesValueMinor} ticks**`);
    expect(after.tradesValueMinor).toBeLessThan(0);
  });

  it('L17: average moves of the example paths; the storm lab moves further than the calm one', () => {
    const avg = (p: number[]) => p.slice(1).reduce((s, v, i) => s + Math.abs(v - (p[i] ?? v)), 0) / (p.length - 1);
    expect(textOf('L17')).toContain(`= **${avg([10_000, 10_001, 9_999, 10_000, 10_002])} ticks**`);
    expect(textOf('L17')).toContain(`= **${avg([10_000, 10_004, 9_998, 10_006, 9_996])} ticks**`);
    expect(answerOf('Q018')).toBe(`${avg([10_000, 10_004, 9_998, 10_006, 9_996])} ticks`);
    const calm = ok(sandbox('L17', 0));
    const storm = ok(sandbox('L17', 1));
    expect(Math.abs(storm.markTicks - 10_000)).toBeGreaterThan(Math.abs(calm.markTicks - 10_000));
  });

  it('L18: second in the queue gets nothing from a buy of 2; a buy of 8 reaches 10,003', () => {
    const t = traceOrder({ side: 'buy', quantity: 2 }, queueOrders(false));
    expect(t.fills.map((f) => [f.owner, f.quantity])).toEqual([['Trader A', 2]]);
    const eight = traceOrder({ side: 'buy', quantity: 8 }, queueOrders(false));
    const atBest = eight.fills.filter((f) => f.priceTicks === 10_002).reduce((q, f) => q + f.quantity, 0);
    expect(eight.fills.at(-1)).toMatchObject({ priceTicks: 10_003, quantity: 1 });
    expect(textOf('L18')).toContain(`try a buy of 8: all ${atBest} units at 10,002 fill, and the last unit goes to 10,003`);
    expect(textOf('L18')).toContain(`Trader A sells **${t.fills[0]?.quantity} units**; you sell **none**`);
    expect(traceOrder({ side: 'buy', quantity: 7 }, queueOrders(false)).fills.every((f) => f.priceTicks === 10_002)).toBe(true);
  });
});

describe('honest claims', () => {
  it('no lesson or question promises profit or presents a simulated result as a real-world prediction', () => {
    const banned = /guarantee|risk[- ]free|sure profit|always (profit|win|make money)|will make money|real[- ]world (returns?|results?)|predicts? (the|real)/i;
    for (const l of academy.lessons) expect(`${l.title} ${l.summary} ${textOf(l.id)}`, l.id).not.toMatch(banned);
    for (const q of academy.questions.values()) expect(`${q.prompt} ${q.options.map((o) => o.text).join(' ')} ${q.explanation}`, q.id).not.toMatch(banned);
    expect(textOf('L16')).toContain('not a forecast of how any real asset reacts to news');
  });
});
