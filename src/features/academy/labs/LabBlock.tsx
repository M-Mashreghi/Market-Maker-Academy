import type { LabKind, LabParams } from '../../../content/schema';
import { MarketSandboxLab } from './MarketSandboxLab';
import { QuoteSpreadLab } from './QuoteSpreadLab';

/** Labs this version can show. Content using any other lab fails validation (content/academy.ts). */
export const IMPLEMENTED_LABS: ReadonlySet<LabKind> = new Set(['quote_spread', 'market_sandbox']);

export function LabBlock({ lab, params }: { readonly lab: LabKind; readonly params: LabParams }) {
  switch (lab) {
    case 'quote_spread':
      return <QuoteSpreadLab bidTicks={params.bidTicks ?? 1} askTicks={params.askTicks ?? 2} />;
    case 'market_sandbox':
      return <MarketSandboxLab params={{ scenarioId: params.scenarioId ?? '', seed: params.seed ?? 'lab', runSeconds: params.runSeconds ?? 30, ...(params.bidTicks !== undefined && { bidTicks: params.bidTicks }), ...(params.askTicks !== undefined && { askTicks: params.askTicks }), ...(params.size !== undefined && { size: params.size }) }} />;
    default:
      return null;
  }
}
