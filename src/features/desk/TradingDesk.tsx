import { useMemo, useState } from 'react';
import type { FeeSchedule } from '../../core/portfolio/ledger';
import type { PublicRunView, ScenarioDefinition } from '../../core/types';
import { analyzeQuote, initialDraft } from './quote';
import { QuoteEditor } from './QuoteEditor';
import { QuoteProblems } from './QuoteProblems';
import { QuoteSummary } from './QuoteSummary';

export interface TradingDeskProps {
  readonly view: PublicRunView;
  readonly scenario: ScenarioDefinition;
  readonly fees?: FeeSchedule | undefined;
}

/** The player's working area on the trading desk (TASK-2.3). */
export function TradingDesk({ view, scenario, fees }: TradingDeskProps) {
  const [draft, setDraft] = useState(() => initialDraft(view, scenario.asset.initialMidTicks));
  const analysis = useMemo(() => analyzeQuote(draft, { view, scenario, fees }), [draft, view, scenario, fees]);
  return (
    <>
      <QuoteEditor draft={draft} onChange={setDraft} />
      <QuoteProblems analysis={analysis} id="quote-problems" />
      <QuoteSummary analysis={analysis} maxAbsInventory={scenario.portfolio.maxAbsInventory} shortAllowed={scenario.portfolio.shortAllowed} />
    </>
  );
}
