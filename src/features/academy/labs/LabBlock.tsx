import type { LabKind, LabParams } from '../../../content/schema';
import { ExpectedValueLab } from './ExpectedValueLab';
import { MarketSandboxLab } from './MarketSandboxLab';
import { OrderTraceLab } from './OrderTraceLab';
import { QuoteSpreadLab } from './QuoteSpreadLab';

/** Labs this version can show. Content using any other lab fails validation (content/academy.ts). */
export const IMPLEMENTED_LABS: ReadonlySet<LabKind> = new Set(['quote_spread', 'order_trace', 'expected_value', 'market_sandbox']);

export function LabBlock({ lab, params }: { readonly lab: LabKind; readonly params: LabParams }) {
  switch (lab) {
    case 'quote_spread':
      return <QuoteSpreadLab bidTicks={params.bidTicks ?? 1} askTicks={params.askTicks ?? 2} />;
    case 'market_sandbox':
      return <MarketSandboxLab params={{ scenarioId: params.scenarioId ?? '', seed: params.seed ?? 'lab', runSeconds: params.runSeconds ?? 30, ...(params.bidTicks !== undefined && { bidTicks: params.bidTicks }), ...(params.askTicks !== undefined && { askTicks: params.askTicks }), ...(params.size !== undefined && { size: params.size }) }} />;
    case 'order_trace':
      return <OrderTraceLab size={params.size ?? 1} limitTicks={params.limitTicks} book={params.book} />;
    case 'expected_value':
      return <ExpectedValueLab />;
    default:
      return null;
  }
}
