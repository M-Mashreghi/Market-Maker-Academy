import { useState } from 'react';
import { hrefFor } from '../../app/routes';
import { Button } from '../../shared/ui';
import { ModeDetails } from './ModeDetails';
import { ModePicker } from './ModePicker';
import { findMode, GAME_MODES, type GameModeId } from './modes';
import { QuickStart } from './QuickStart';
import { SeedForm } from './SeedForm';
import { newSeed, runIdFor } from './runSetup';

const browserRandomBytes = (length: number) => crypto.getRandomValues(new Uint8Array(length));

/**
 * Play screen body (TASK-2.2): quick start, mode cards, the selected mode's
 * rules, then Start. Start draws a fresh seed and opens `#/play/<mode>-<seed>`.
 */
export function PlayScreen({ randomBytes = browserRandomBytes }: { readonly randomBytes?: (length: number) => Uint8Array }) {
  const [selected, setSelected] = useState<GameModeId>('classic');
  const mode = findMode(selected) ?? GAME_MODES[0];
  const start = () => {
    if (mode === undefined) return;
    window.location.hash = hrefFor('play-run', { runId: runIdFor(mode.id, newSeed(randomBytes)) });
  };
  return (
    <>
      <p>Choose a game mode, read its rules, then quote a bid and an ask in a simulated market.</p>
      <QuickStart />
      <ModePicker selected={selected} onSelect={setSelected} />
      {mode !== undefined && (
        <>
          <ModeDetails mode={mode} />
          <p>
            <Button onClick={start}>Start {mode.title}</Button>
          </p>
          <SeedForm mode={mode} />
        </>
      )}
    </>
  );
}
