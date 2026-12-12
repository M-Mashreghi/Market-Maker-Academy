import { useState } from 'react';
import { Feedback } from '../../shared/ui';
import { ModePicker } from './ModePicker';
import type { GameModeId } from './modes';
import { QuickStart } from './QuickStart';

/** Play screen body (TASK-2.2): quick start, then mode selection. */
export function PlayScreen() {
  const [selected, setSelected] = useState<GameModeId>('classic');
  return (
    <>
      <p>Choose a game mode, read its rules, then quote a bid and an ask in a simulated market.</p>
      <QuickStart />
      <ModePicker selected={selected} onSelect={setSelected} />
      <Feedback tone="info">You can compare the modes now; starting a run is not available yet.</Feedback>
    </>
  );
}
