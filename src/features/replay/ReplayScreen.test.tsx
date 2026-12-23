// @vitest-environment jsdom
import { memoryBackend } from '../../storage/backend';
import { createRunStore } from '../runs/runStore';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { playPolicy } from '../../app/referencePolicies';
import type { Timer } from '../../app/sessionClock';
import { clockText } from '../market/series';
import { findMode } from '../play/modes';
import { rememberFinishedRun } from '../result/finishedRuns';
import { recordOfRun } from './replayRecord';
import { RecordReplay, ReplayScreen } from './ReplayScreen';
import { buildTimeline } from './timeline';

afterEach(cleanup);

const mode = findMode('classic');
if (mode === undefined) throw new Error('classic');
const runId = 'classic-replayui01';
const played = playPolicy(mode, 'replayui01', { name: 'q', halfSpreadTicks: 2, size: 1, requoteEverySec: 5, inventoryBand: 3 });
rememberFinishedRun({ runId, result: played.result, snapshot: played.snapshot, reveal: played.reveal });
const timeline = buildTimeline(recordOfRun(runId, 'classic', played.result));
if (!timeline.ok) throw new Error(timeline.reason);

function fakeTimer() {
  const ticks: { ms: number; tick: () => void }[] = [];
  const timer: Timer = {
    now: () => 0,
    every: (ms, tick) => {
      const entry = { ms, tick };
      ticks.push(entry);
      return () => void ticks.splice(ticks.indexOf(entry), 1);
    },
  };
  const fire = (n = 1) => act(() => {
    for (let i = 0; i < n; i += 1) for (const t of [...ticks]) t.tick();
  });
  return { timer, ticks, fire };
}

describe('replay screen (TASK-6.1.3)', () => {
  it('shows the verified replay, scrubs, steps and jumps between fills', async () => {
    const user = userEvent.setup();
    render(<ReplayScreen runId={runId} />);
    expect(screen.getByText(/the result matches the recorded run exactly/)).toBeInTheDocument();
    const scrub = screen.getByRole('slider', { name: /Replay time/ });
    expect(scrub).toHaveAttribute('aria-valuetext', `0:00 of ${clockText(timeline.result.endedAtMs)}, 0 of ${timeline.fills.length} fills`);
    expect(screen.getByRole('button', { name: 'Step back' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous fill' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Step forward' }));
    expect(scrub).toHaveValue('1');
    // jsdom has no keyboard model for range inputs; a change event is what the browser sends.
    fireEvent.change(scrub, { target: { value: String(timeline.frames.length - 1) } });
    expect(scrub).toHaveValue(String(timeline.frames.length - 1));
    expect(screen.getByRole('button', { name: 'Next fill' })).toBeDisabled();
    expect(screen.getByText(`${timeline.fills.length} of ${timeline.fills.length}`)).toBeInTheDocument();
    fireEvent.change(scrub, { target: { value: '0' } });

    expect(timeline.fills.length).toBeGreaterThan(1);
    const first = timeline.fills[0];
    if (first === undefined) throw new Error('fill');
    await user.click(screen.getByRole('button', { name: 'Next fill' }));
    expect(scrub).toHaveValue(String(first.frameIndex));
    expect(screen.getByRole('button', { name: `Fill 1 at ${clockText(first.atMs)}` })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText(`1 of ${timeline.fills.length}`)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next fill' }));
    await user.click(screen.getByRole('button', { name: 'Previous fill' }));
    expect(scrub).toHaveValue(String(first.frameIndex));
    const last = timeline.fills[timeline.fills.length - 1];
    if (last === undefined) throw new Error('fill');
    await user.click(screen.getByRole('button', { name: `Fill ${last.number} at ${clockText(last.atMs)}` }));
    expect(scrub).toHaveValue(String(last.frameIndex));
    expect(screen.getByRole('link', { name: 'Back to the debrief' })).toHaveAttribute('href', `#/result/${runId}`);
  });

  it('plays at the chosen speed, pauses, and stops at the end', async () => {
    const user = userEvent.setup();
    const t = fakeTimer();
    render(<ReplayScreen runId={runId} timer={t.timer} />);
    const scrub = screen.getByRole('slider', { name: /Replay time/ });
    await user.click(screen.getByRole('radio', { name: '4x' }));
    await user.click(screen.getByRole('button', { name: 'Play' }));
    expect(t.ticks.map((x) => x.ms)).toEqual([250]);
    expect(screen.getByText(/^Playing at 4x\./)).toBeInTheDocument();
    t.fire(3);
    expect(scrub).toHaveValue('3');
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(t.ticks).toHaveLength(0);
    t.fire(5);
    expect(scrub).toHaveValue('3');
    await user.click(screen.getByRole('button', { name: 'Play' }));
    t.fire(timeline.frames.length + 5);
    expect(scrub).toHaveValue(String(timeline.frames.length - 1));
    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument();
    expect(t.ticks).toHaveLength(0);
  });

  it('shows only what the player saw: no hidden value appears', () => {
    render(<ReplayScreen runId={runId} />);
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/fair value|hidden|informed/i);
    expect(within(screen.getByRole('region', { name: /^At / })).getByText('Market price')).toBeInTheDocument();
  });

  it('explains an unknown run and refuses a record that does not reproduce', async () => {
    render(<ReplayScreen runId="classic-unknown001" store={createRunStore({ backend: memoryBackend() })} />);
    expect(await screen.findByText(/nothing to replay/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Play this market from the start' })).toHaveAttribute('href', '#/play/classic-unknown001');
    cleanup();
    render(<RecordReplay record={{ ...recordOfRun(runId, 'classic', played.result), finalResultDigest: 'f'.repeat(64) }} />);
    expect(screen.getByText(/This replay cannot be shown: Re-simulating the recorded actions gives a different result/)).toBeInTheDocument();
    expect(screen.queryByRole('slider')).toBeNull();
  });
});
