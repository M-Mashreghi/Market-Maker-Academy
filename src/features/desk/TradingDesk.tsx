import { useState } from 'react';
import type { PublicRunView, ScenarioDefinition } from '../../core/types';
import { initialDraft } from './quote';
import { QuoteEditor } from './QuoteEditor';

export interface TradingDeskProps {
  readonly view: PublicRunView;
  readonly scenario: ScenarioDefinition;
}

/** The player's working area on the trading desk (TASK-2.3). */
export function TradingDesk({ view, scenario }: TradingDeskProps) {
  const [draft, setDraft] = useState(() => initialDraft(view, scenario.asset.initialMidTicks));
  return <QuoteEditor draft={draft} onChange={setDraft} />;
}
