// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createGameAdapter, submitQuote } from '../../../app/gameAdapter';
import { buildAcademy } from '../../../content/academy';
import { createEngine, isRejection } from '../../../core/sim';
import { modeForScenario } from '../../play/modes';
import { MarketSandboxLab, runSandbox } from './MarketSandboxLab';
import { QuoteSpreadLab } from './QuoteSpreadLab';
import { IMPLEMENTED_LABS } from './LabBlock';
import course from '../fixtures/course-fixture.json';
import glossary from '../../../../content/glossary-terms.json';
import reading from '../fixtures/lesson-L90.json';
import labLesson from '../fixtures/lesson-L91.json';

afterEach(cleanup);

describe('quote spread lab', () => {
  it('computes spread and midprice as you type, including a half-tick midprice', async () => {
    render(<QuoteSpreadLab bidTicks={9_995} askTicks={10_005} />);
    expect(screen.getByRole('status')).toHaveTextContent('Spread: 10 ticks ($0.10 in cash). Midprice: 10,000 ticks ($100.00).');
    const ask = screen.getByLabelText('Ask (ticks)');
    await userEvent.clear(ask);
    await userEvent.type(ask, '10004');
    expect(screen.getByRole('status')).toHaveTextContent('Spread: 9 ticks ($0.09 in cash). Midprice: 9,999.5 ticks, halfway between two ticks ($99.995).');
  });

  it('explains why a crossed or empty quote has no spread', async () => {
    render(<QuoteSpreadLab bidTicks={9_995} askTicks={10_005} />);
    const bid = screen.getByLabelText('Bid (ticks)');
    await userEvent.clear(bid);
    await userEvent.type(bid, '10005');
    expect(screen.getByRole('status')).toHaveTextContent('The game refuses this quote: your bid (10,005) must be below your ask (10,005)');
    await userEvent.clear(bid);
    expect(screen.getByRole('status')).toHaveTextContent('Enter two whole numbers of ticks');
  });
});

describe('market sandbox lab', () => {
  const params = { scenarioId: 'S01', seed: 'lesson-fixture', runSeconds: 30 };

  it('uses the real engine: the same fills as a free-play run with the same seed and quote', () => {
    const lab = runSandbox(params, { bid: 9_998, ask: 10_002, size: 2 });
    const mode = modeForScenario('S01');
    if (mode === undefined) throw new Error('S01');
    const api = createEngine(mode.engineOptions);
    const created = api.createRun(mode.scenario, 'lab-lesson-fixture');
    if (isRejection(created)) throw new Error(created.code);
    const adapter = createGameAdapter(api, api.start(created).state);
    submitQuote(adapter, { bid: 9_998, ask: 10_002, size: 2 }, 1);
    adapter.advanceTo(30_000);
    if (!lab.ok) throw new Error(lab.message);
    expect(lab.fills.map((f) => [f.atMs, f.quantity, f.priceTicks])).toEqual(adapter.getView().myFills.map((f) => [f.at, f.quantity, f.priceTicks]));
    expect(lab.fills.length).toBeGreaterThan(0);
    expect(runSandbox(params, { bid: 9_998, ask: 10_002, size: 2 })).toEqual(lab);
  });

  it('a quote far from the market gets no fill, and an unknown scenario or refused quote is explained', () => {
    expect(runSandbox(params, { bid: 9_000, ask: 11_000, size: 2 })).toMatchObject({ ok: true, fills: [], position: 0, cashChangeMinor: 0, tradesValueMinor: 0 });
    expect(runSandbox({ ...params, scenarioId: 'S77' }, { bid: 1, ask: 2, size: 1 })).toEqual({ ok: false, message: 'Scenario S77 is not available.' });
    expect(runSandbox(params, { bid: 9_998, ask: 10_002, size: 999 })).toMatchObject({ ok: false, message: expect.stringMatching(/^Your bid was refused: /) });
  });

  it('shows the fills of a run in plain words', async () => {
    render(<MarketSandboxLab params={{ ...params, bidTicks: 9_998, askTicks: 10_002, size: 2 }} />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    await userEvent.click(screen.getByRole('button', { name: 'Run 30 seconds' }));
    expect(screen.getByRole('status')).toHaveTextContent(/^\d+ fills?\. Position change [+-]\d+ units, cash change ([+-]\$[\d,]+\.\d\d|\$0\.00)\. Market price at the end: [\d,]+ ticks\. Your trades are worth ([+-]\$[\d,]+\.\d\d|\$0\.00) at that price\./);
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(/^0:\d\d: you (bought|sold) \d+ at [\d,]+ ticks$/);
  });
});

describe('market sandbox seed', () => {
  it('runs another seed when the reader changes it, and refuses a malformed one', async () => {
    render(<MarketSandboxLab params={{ scenarioId: 'S01', seed: 'lesson-fixture', runSeconds: 30, bidTicks: 9_998, askTicks: 10_002, size: 2 }} />);
    const seed = screen.getByLabelText('Seed');
    await userEvent.click(screen.getByRole('button', { name: 'Run 30 seconds' }));
    const first = screen.getByRole('status').textContent;
    await userEvent.clear(seed);
    await userEvent.type(seed, 'another-seed');
    await userEvent.click(screen.getByRole('button', { name: 'Run 30 seconds' }));
    const other = runSandbox({ scenarioId: 'S01', seed: 'another-seed', runSeconds: 30 }, { bid: 9_998, ask: 10_002, size: 2 });
    if (!other.ok) throw new Error(other.message);
    expect(screen.getByRole('status')).toHaveTextContent(`Market price at the end: ${other.markTicks.toLocaleString('en-US')} ticks.`);
    expect(screen.getByRole('status').textContent).not.toBe(first);
    await userEvent.clear(seed);
    await userEvent.type(seed, 'no spaces!');
    await userEvent.click(screen.getByRole('button', { name: 'Run 30 seconds' }));
    expect(screen.getByRole('status')).toHaveTextContent('A seed is 1 to 32 lower-case letters, digits or dashes.');
  });
});

describe('content with a lab this version cannot show', () => {
  it('fails validation instead of rendering an empty example', () => {
    const lesson = structuredClone(labLesson);
    lesson.blocks[1] = { kind: 'lab', lab: 'expected_value', params: {}, text: 'Price a dice payoff.' } as never;
    const a = buildAcademy({ course, glossary, lessons: { 'lesson-L90.json': reading, 'lesson-L91.json': lesson }, questions: {} }, new Set(['S01']), new Set(['quote_spread']));
    expect(a.ok ? [] : a.problems).toEqual(['lesson-L91.json: the expected_value lab is not available in this version']);
    expect(IMPLEMENTED_LABS).toEqual(new Set(['quote_spread', 'order_trace', 'expected_value', 'market_sandbox']));
  });
});
