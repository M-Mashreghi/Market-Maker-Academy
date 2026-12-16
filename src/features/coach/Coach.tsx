import { useState } from 'react';
import type { DomainEvent, RunStatus } from '../../core/types';
import { Button, Panel } from '../../shared/ui';
import { currentTip, TIP_STEPS } from './tips';

/** Whether tips are hidden, remembered for this page visit only. */
let hiddenForVisit = false;

export interface CoachProps {
  readonly events: readonly DomainEvent[];
  readonly now: number;
  readonly status: RunStatus;
}

/** Optional tips for a first game. They sit in the page, so they never cover or block the desk. */
export function Coach({ events, now, status }: CoachProps) {
  const [hidden, setHidden] = useState(hiddenForVisit);
  const toggle = (next: boolean) => {
    hiddenForVisit = next;
    setHidden(next);
  };
  if (hidden) {
    return (
      <p>
        <Button variant="secondary" onClick={() => toggle(false)}>
          Show tips
        </Button>
      </p>
    );
  }
  const tip = currentTip(events, now, status);
  return (
    <Panel title="Tips for your first game">
      <div aria-live="polite">
        <h3>
          Step {tip.step} of {TIP_STEPS}: {tip.title}
        </h3>
        <p>{tip.text}</p>
      </div>
      <Button variant="secondary" onClick={() => toggle(true)}>
        Hide tips
      </Button>
    </Panel>
  );
}
