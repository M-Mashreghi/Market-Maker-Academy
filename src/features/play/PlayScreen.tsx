import { useState } from 'react';
import { Feedback } from '../../shared/ui';
import { ModePicker } from './ModePicker';
import { ModeDetails } from './ModeDetails';
import { findMode, GAME_MODES, type GameModeId } from './modes';
import { QuickStart } from './QuickStart';

/** Play screen body (TASK-2.2): quick start, then mode selection. */
export function PlayScreen() {
  const [selected, setSelected] = useState<GameModeId>('classic');
  const mode = findMode(selected) ?? GAME_MODES[0];
  return (
    <>
      <p>Choose a game mode, read its rules, then quote a bid and an ask in a simulated market.</p>
      <QuickStart />
      <ModePicker selected={selected} onSelect={setSelected} />
      {mode !== undefined && <ModeDetails mode={mode} />}
      <Feedback tone="info">You can compare the modes now; starting a run is not available yet.</Feedback>
    </>
  );
}
