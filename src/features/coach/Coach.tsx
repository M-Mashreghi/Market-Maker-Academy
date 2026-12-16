import { useId, useRef, useState } from 'react';
import type { FeeSchedule } from '../../core/portfolio/ledger';
import type { DomainEvent, PublicRunView, ScenarioDefinition } from '../../core/types';
import { Button, Panel } from '../../shared/ui';
import { firstMoments } from './moments';
import { currentTip, TIP_STEPS } from './tips';

/** Whether tips are hidden, remembered for this page visit only. */
let hiddenForVisit = false;

export interface CoachProps {
  readonly events: readonly DomainEvent[];
  readonly view: PublicRunView;
  readonly scenario: ScenarioDefinition;
  readonly fees?: FeeSchedule | undefined;
  /** Move to an event in the event log. */
  readonly onShowEvent: (seq: number) => void;
}

/**
 * Optional guide for a first game (TASK-2.7.3, TASK-2.8): the next step, then
 * an explanation of the player's own first order, fill and rejection. It sits
 * in the page, so it never covers or blocks the desk. One button hides and
 * shows it, and Escape inside it hides it too.
 */
export function Coach({ events, view, scenario, fees, onShowEvent }: CoachProps) {
  const [hidden, setHidden] = useState(hiddenForVisit);
  const toggleButton = useRef<HTMLDivElement>(null);
  const id = useId();
  const toggle = (next: boolean) => {
    hiddenForVisit = next;
    setHidden(next);
  };
  const tip = currentTip(events, view.now, view.status, view.myOrders.length);
  const moments = hidden ? [] : firstMoments(events, scenario, fees);
  return (
    <div
      className="coach"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || hidden) return;
        toggle(true);
        toggleButton.current?.querySelector('button')?.focus();
      }}
    >
      <div ref={toggleButton}>
        <Button variant="secondary" aria-expanded={!hidden} aria-controls={id} onClick={() => toggle(!hidden)}>
          {hidden ? 'Show tips' : 'Hide tips'}
        </Button>
      </div>
      <div id={id}>
        {!hidden && (
          <Panel title="Tips for your first game">
            <div aria-live="polite">
              <h3>
                Step {tip.step} of {TIP_STEPS}: {tip.title}
              </h3>
              <p>{tip.text}</p>
            </div>
            {moments.map((m) => (
              <div key={m.id} className="coach__moment">
                <h3>{m.title}</h3>
                <p>{m.text}</p>
                <Button variant="secondary" onClick={() => onShowEvent(m.eventSeq)}>
                  Show event {m.eventSeq} in the log
                </Button>
              </div>
            ))}
          </Panel>
        )}
      </div>
    </div>
  );
}
