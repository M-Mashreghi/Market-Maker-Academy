/** Risk rejection codes and UI-safe messages (TASK-1.10.4). */
import { describe, expect, it } from 'vitest';
import scenarioS01 from '../../../examples/scenario-S01.json';
import { bid, must, startAt } from '../../test/engineKit';
import { DOMAIN_ERROR_MESSAGES, type DomainErrorCode, type OrderId, type Quantity, type ScenarioDefinition } from '../types';
import { explainRejection, exposureSummary, RISK_REJECTION_CODES } from './explain';
import { createEngine, inspectRun, strictInvariantProbe } from './run';

const S01 = scenarioS01 as ScenarioDefinition;
const api = createEngine({ invariantProbe: strictInvariantProbe });
const AGENT_IDS = /noise-taker|uninformed-maker|inventory-maker|informed-trader|fair|signal/i;

describe('rejection message catalog', () => {
  it('every code has a short English message that ends with a period and names no agent or hidden-market data', () => {
    for (const [code, message] of Object.entries(DOMAIN_ERROR_MESSAGES)) {
      expect(message, code).toMatch(/^[A-Z][^]*\.$/);
      expect(message.length, code).toBeLessThanOrEqual(120);
      expect(message, code).not.toMatch(AGENT_IDS);
    }
  });

  it('lists the risk codes, each with a catalog message', () => {
    for (const code of RISK_REJECTION_CODES) expect(DOMAIN_ERROR_MESSAGES[code as DomainErrorCode]).toBeDefined();
  });
});

describe('engine risk rejections carry the catalog message and an explanation from the player view only', () => {
  const s0 = must(api.submitAction(startAt(api, S01, 'explain', 4_000), bid('open-bid', 9_000, 5)));
  const summary = () => exposureSummary(api.getPlayerView(s0), S01.portfolio);

  it('summarizes reserved cash, reserved inventory and open orders separately', () => {
    const sum = summary();
    expect(sum.reservedCashMinor).toBe(45_000);
    expect(sum.freeCashMinor).toBe(1_000_000 - 45_000);
    expect(sum.openBuyQuantity).toBe(5);
    expect(sum.freeInventory).toBe(10);
    expect(sum.buyHeadroom).toBe(25 - 10 - 5);
    expect(sum.sellHeadroom).toBe(10);
  });

  it.each([
    ['INSUFFICIENT_CASH', bid('big', 100_000, 10), 'Free cash is 9550.00: cash 10000.00 minus 450.00 reserved by your open buy orders.'],
    ['INSUFFICIENT_INVENTORY', { kind: 'place_market', orderId: 'dump', side: 'sell', quantity: 11 }, 'Free inventory is 10 units: position 10 minus 0 units reserved by your open sell orders.'],
    ['POSITION_LIMIT', bid('many', 9_000, 11), 'Counting your open orders, you can buy 10 units more and sell 10 units more within the limit of 25.'],
  ])('%s', (code, action, detail) => {
    const t = api.submitAction(s0, action as never);
    expect(t.rejection?.code).toBe(code);
    expect(t.rejection?.message).toBe(DOMAIN_ERROR_MESSAGES[code as DomainErrorCode]);
    expect(inspectRun(t.state).book).toBe(inspectRun(s0).book);
    const text = explainRejection(t.rejection ?? { code: 'INVALID_ID', message: '' }, summary());
    expect(text).toBe(`${DOMAIN_ERROR_MESSAGES[code as DomainErrorCode]} ${detail}`);
    expect(text).not.toMatch(AGENT_IDS);
  });

  it('non-risk codes are explained by the catalog message alone', () => {
    const t = api.submitAction(s0, { kind: 'place_market', orderId: 'q' as OrderId, side: 'buy', quantity: 0 as Quantity });
    expect(t.rejection?.code).toBe('INVALID_QUANTITY');
    expect(explainRejection(t.rejection ?? { code: 'INVALID_ID', message: '' }, summary())).toBe(DOMAIN_ERROR_MESSAGES.INVALID_QUANTITY);
  });

  it('with shorts allowed, sell headroom extends below zero down to the limit', () => {
    const shorts = exposureSummary(api.getPlayerView(s0), { maxAbsInventory: 25, shortAllowed: true });
    expect(shorts.sellHeadroom).toBe(10 + 25);
  });
});
