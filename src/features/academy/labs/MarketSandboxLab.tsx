import { useState } from 'react';
import { createGameAdapter, submitQuote } from '../../../app/gameAdapter';
import { createEngine, isRejection } from '../../../core/sim';
import { Button, NumberInput, parseIntegerInput } from '../../../shared/ui';
import { modeForScenario } from '../../play/modes';

export interface SandboxParams {
  readonly scenarioId: string;
  readonly seed: string;
  readonly runSeconds: number;
  readonly bidTicks?: number;
  readonly askTicks?: number;
  readonly size?: number;
}

export interface SandboxFill {
  readonly atMs: number;
  readonly side: 'bought' | 'sold';
  readonly quantity: number;
  readonly priceTicks: number;
}

export type SandboxOutcome =
  | { readonly ok: true; readonly fills: readonly SandboxFill[]; readonly position: number; readonly cashChangeMinor: number; readonly markTicks: number; readonly tradesValueMinor: number }
  | { readonly ok: false; readonly message: string };

/**
 * Runs one quote in a fresh, private engine run (TASK-3.1.4): the same engine,
 * matching and accounting as free play, never a scripted outcome. The same
 * seed and quote always give the same result.
 */
export function runSandbox(params: SandboxParams, quote: { readonly bid: number; readonly ask: number; readonly size: number }): SandboxOutcome {
  const mode = modeForScenario(params.scenarioId);
  if (mode === undefined) return { ok: false, message: `Scenario ${params.scenarioId} is not available.` };
  const api = createEngine(mode.engineOptions);
  const created = api.createRun(mode.scenario, `lab-${params.seed}`);
  if (isRejection(created)) return { ok: false, message: created.message };
  const started = api.start(created);
  if (started.rejection !== null) return { ok: false, message: started.rejection.message };
  const adapter = createGameAdapter(api, started.state);
  const before = adapter.getView().portfolio;
  const placed = submitQuote(adapter, quote, 1);
  if (!placed.placed) return { ok: false, message: `Your ${placed.side} was refused: ${placed.rejection.message}` };
  adapter.advanceTo(params.runSeconds * 1_000);
  const view = adapter.getView();
  const fills = view.myFills.map((f) => {
    const bought = (f.makerActorId === 'player') === (f.aggressorSide === 'sell');
    return { atMs: f.at as number, side: bought ? ('bought' as const) : ('sold' as const), quantity: f.quantity as number, priceTicks: f.priceTicks as number };
  });
  const position = view.portfolio.position - before.position;
  const cashChangeMinor = view.portfolio.cashMinor - before.cashMinor;
  // Your trades only: cash they moved plus the units they added, valued at the final market price.
  const tradesValueMinor = cashChangeMinor + position * view.markTicks * mode.scenario.asset.tickValueMinor;
  return { ok: true, fills, position, cashChangeMinor, markTicks: view.markTicks, tradesValueMinor };
}

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1_000) % 60).padStart(2, '0')}`;
const money = (minor: number) => `${minor < 0 ? '-' : '+'}${(Math.abs(minor) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

const SEED_TEXT = /^[a-z0-9-]{1,32}$/;

export function MarketSandboxLab({ params }: { readonly params: SandboxParams }) {
  const mode = modeForScenario(params.scenarioId);
  const start = params.bidTicks ?? (mode?.scenario.asset.initialMidTicks ?? 10_000) - 2;
  const [bid, setBid] = useState(String(start));
  const [ask, setAsk] = useState(String(params.askTicks ?? start + 4));
  const [size, setSize] = useState(String(params.size ?? 2));
  const [seed, setSeed] = useState(params.seed);
  const [outcome, setOutcome] = useState<SandboxOutcome | null>(null);
  const b = parseIntegerInput(bid, { min: 1, max: 1_000_000 });
  const a = parseIntegerInput(ask, { min: 1, max: 1_000_000 });
  const s = parseIntegerInput(size, { min: 1, max: 25 });
  const run = () => {
    if (!b.ok || !a.ok || !s.ok) return setOutcome({ ok: false, message: 'Enter a whole number for the bid, the ask and the size first.' });
    if (b.value >= a.value) return setOutcome({ ok: false, message: 'Your bid must be below your ask.' });
    if (!SEED_TEXT.test(seed)) return setOutcome({ ok: false, message: 'A seed is 1 to 32 lower-case letters, digits or dashes.' });
    setOutcome(runSandbox({ ...params, seed }, { bid: b.value, ask: a.value, size: s.value }));
  };
  return (
    <div className="lab" role="group" aria-label="Market sandbox">
      <p className="muted">
        {mode?.title ?? params.scenarioId} market. Your quote is placed at the start and the market runs for {params.runSeconds} simulated seconds. The same seed always gives the same market; a different seed gives a different one.
      </p>
      <div className="lab-inputs">
        <NumberInput label="Bid (ticks)" value={bid} min={1} max={1_000_000} step={1} onChange={setBid} />
        <NumberInput label="Ask (ticks)" value={ask} min={1} max={1_000_000} step={1} onChange={setAsk} />
        <NumberInput label="Size (units)" value={size} min={1} max={25} step={1} onChange={setSize} />
        <label className="ui-field">
          <span className="ui-field__label">Seed</span>
          <input className="ui-number-input" type="text" value={seed} maxLength={32} spellCheck={false} autoComplete="off" onChange={(e) => setSeed(e.target.value.trim().toLowerCase())} />
        </label>
      </div>
      <p>
        <Button onClick={run}>Run {params.runSeconds} seconds</Button>
      </p>
      <div role="status" className="lab-result">
        {outcome === null ? null : !outcome.ok ? (
          <p>{outcome.message}</p>
        ) : (
          <>
            <p>
              {outcome.fills.length === 0
                ? 'Nobody traded with your quote. Try prices closer to the market.'
                : `${outcome.fills.length} fill${outcome.fills.length === 1 ? '' : 's'}. Position change ${outcome.position >= 0 ? '+' : ''}${outcome.position} units, cash change ${money(outcome.cashChangeMinor)}. Market price at the end: ${outcome.markTicks.toLocaleString('en-US')} ticks. Your trades are worth ${money(outcome.tradesValueMinor)} at that price.`}
            </p>
            {outcome.fills.length > 0 && (
              <ul>
                {outcome.fills.map((f, i) => (
                  <li key={i}>
                    {clock(f.atMs)}: you {f.side} {f.quantity} at {f.priceTicks.toLocaleString('en-US')} ticks
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
