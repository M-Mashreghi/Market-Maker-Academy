/**
 * TypeScript mirror of specs/schemas/scenario-v1.schema.json. Runtime
 * validation of untrusted JSON against this contract arrives with TASK-0.7 /
 * the content pipeline; this type is the compile-time contract.
 */
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type AgentType = 'noise_taker' | 'uninformed_maker' | 'informed_trader' | 'inventory_maker';
export type EventModelType = 'calm' | 'shock' | 'informed' | 'mixed';
export type RevealPolicy = 'public_only' | 'reveal_private_after_finish';

export interface ScenarioDefinition {
  readonly schemaVersion: 1;
  /** Pattern ^S[0-9]{2}$ */
  readonly id: string;
  readonly version: number;
  readonly title: string;
  readonly difficulty: Difficulty;
  readonly durationVirtualSec: number;
  readonly asset: {
    readonly symbol: string;
    readonly initialMidTicks: number;
    readonly tickValueMinor: number;
  };
  readonly portfolio: {
    readonly initialCashMinor: number;
    readonly initialInventory: number;
    readonly maxAbsInventory: number;
    readonly shortAllowed: boolean;
  };
  /**
   * Agent groups. The optional overrides (TASK-4.4) replace a type's default
   * parameters for that group: `halfSpreadTicks` for makers only.
   */
  readonly agents: ReadonlyArray<{ readonly type: AgentType; readonly count: number; readonly halfSpreadTicks?: number; readonly maxOrderQuantity?: number }>;
  readonly eventModel: {
    readonly type: EventModelType;
    readonly activityPerMinute: number;
    readonly volatilityTicks: number;
    /**
     * Optional volatility regimes (TASK-4.6): the first starts at 0 with
     * `volatilityTicks`; each later one switches the fair-value noise at
     * `fromMs`. Absent: one regime for the whole run.
     */
    readonly regimes?: ReadonlyArray<{ readonly fromMs: number; readonly volatilityTicks: number }>;
  };
  readonly scoring: {
    readonly rubricVersion: number;
    readonly riskLimitPenalty: number;
  };
  readonly revealPolicy: RevealPolicy;
}
