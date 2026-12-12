import { describe, expect, it } from 'vitest';
import scenarioS01 from '../../../examples/scenario-S01.json';
import accountingGolden from '../../../examples/fixtures/accounting-golden.json';
import manifestSchema from '../../../specs/schemas/run-manifest-v1.schema.json';
import { DOMAIN_ERROR_MESSAGES, LIMITS, PLAYER_ACTOR_ID, type PlayerAction, type ScenarioDefinition } from './index';
import { goldenEndPortfolio, playerQuote, restingBid, sampleEvents, sampleFill } from './fixtures';

describe('domain contracts', () => {
  it('accepts the S01 example scenario as a ScenarioDefinition', () => {
    const scenario = scenarioS01 as ScenarioDefinition;
    expect(scenario.schemaVersion).toBe(1);
    expect(Number.isSafeInteger(scenario.asset.initialMidTicks)).toBe(true);
    expect(Number.isSafeInteger(scenario.portfolio.initialCashMinor)).toBe(true);
  });

  it('keeps all fixture amounts as safe integers (no floating-point money)', () => {
    const amounts = [
      restingBid.priceTicks,
      restingBid.quantity,
      sampleFill.priceTicks,
      sampleFill.quantity,
      sampleFill.makerFeeMinor,
      sampleFill.takerFeeMinor,
      goldenEndPortfolio.cashMinor,
      goldenEndPortfolio.position,
      playerQuote.bid?.priceTicks ?? 0,
      playerQuote.ask?.priceTicks ?? 0,
    ];
    for (const value of amounts) expect(Number.isSafeInteger(value)).toBe(true);
  });

  it('matches the accounting golden end state', () => {
    expect(goldenEndPortfolio.cashMinor).toBe(accountingGolden.expected.cashMinor);
    expect(goldenEndPortfolio.position).toBe(accountingGolden.expected.inventory);
    const equity = goldenEndPortfolio.cashMinor + goldenEndPortfolio.position * accountingGolden.finalMarkTicks * accountingGolden.tickValueMinor;
    expect(equity).toBe(accountingGolden.expected.equityMinor);
  });

  it('records the trade at the resting (maker) order price', () => {
    expect(sampleFill.makerOrderId).toBe(restingBid.id);
    expect(sampleFill.priceTicks).toBe(restingBid.priceTicks);
    expect(sampleFill.takerActorId).toBe(PLAYER_ACTOR_ID);
  });

  it('quotes a bid strictly below the ask', () => {
    expect(playerQuote.bid!.priceTicks).toBeLessThan(playerQuote.ask!.priceTicks);
  });

  it('orders sample events by strictly increasing sequence', () => {
    const seqs = sampleEvents.map((e) => e.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
    expect(new Set(seqs).size).toBe(seqs.length);
  });

  it('marks latent fair value as private, never public', () => {
    for (const event of sampleEvents.filter((e) => e.type === 'fair_value_update')) {
      expect(event.visibility.scope).toBe('private');
    }
  });

  it('uses the same action kinds as the run-manifest schema', () => {
    const schemaKinds = manifestSchema.properties.actionLog.items.properties.kind.enum;
    const contractKinds: PlayerAction['kind'][] = ['place_limit', 'place_market', 'cancel', 'advance'];
    expect([...contractKinds].sort()).toEqual([...schemaKinds].sort());
  });

  it('keeps the seed limit aligned with the run-manifest schema', () => {
    expect(LIMITS.maxSeedLength).toBe(manifestSchema.properties.seed.maxLength);
    expect(LIMITS.maxActionLogLength).toBe(manifestSchema.properties.actionLog.maxItems);
  });

  it('chooses limits whose ledger product can overflow, so multiplication must be checked', () => {
    const worst = LIMITS.maxQuantity * LIMITS.maxPriceTicks * LIMITS.maxTickValueMinor;
    expect(Number.isSafeInteger(worst)).toBe(false);
    expect(Number.isSafeInteger(LIMITS.maxAbsCashMinor)).toBe(true);
  });

  it('provides non-empty English text for every rejection code', () => {
    for (const [code, message] of Object.entries(DOMAIN_ERROR_MESSAGES)) {
      expect(code).toMatch(/^[A-Z_]+$/);
      expect(message.length).toBeGreaterThan(10);
    }
  });
});
