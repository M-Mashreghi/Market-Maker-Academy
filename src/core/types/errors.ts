/**
 * Structured rejection codes. The core returns a code plus safe English text;
 * it never throws for invalid player input and never mutates state on rejection.
 */
export const DOMAIN_ERROR_MESSAGES = {
  INVALID_SIDE: 'Order side must be buy or sell.',
  INVALID_QUANTITY: 'Quantity must be a positive whole number within the allowed size.',
  INVALID_PRICE: 'Price must be a positive whole number of ticks within the allowed range.',
  OFF_TICK_PRICE: 'Price is not on the scenario tick grid.',
  NUMERIC_OVERFLOW: 'The calculation would exceed the safe numeric range and was rejected.',
  DUPLICATE_ORDER_ID: 'An active order with this id already exists.',
  UNKNOWN_ORDER: 'No active order with this id exists.',
  NOT_ORDER_OWNER: 'Only the actor who placed an order can cancel it.',
  INSUFFICIENT_CASH: 'Not enough free cash to cover this buy order and its fees.',
  INSUFFICIENT_INVENTORY: 'Not enough free inventory to cover this sell order.',
  POSITION_LIMIT: 'This order could push your position beyond the scenario limit.',
  CROSSED_QUOTE: 'Your bid must be below your ask.',
  SELF_TRADE: 'This order would trade against your own resting order.',
  RUN_NOT_RUNNING: 'The round is not running, so trading commands are not accepted.',
  INVALID_SEED: 'Seed must be 1 to 256 characters.',
  VERSION_MISMATCH: 'This replay was recorded with a different scenario or engine version.',
  // Added by ADR-0008 (TASK-1.1): constructor rejections that fit no code above.
  INVALID_ID: 'Identifiers must be 1 to 64 letters, digits, ".", "_", ":" or "-".',
  INVALID_FEE_RATE: 'Fee rate must be a whole number of basis points from 0 to 10000.',
  INVALID_AMOUNT: 'Amount must be a decimal number with no more than the allowed fraction digits.',
  INVALID_ORDER_KIND: 'Order kind must be limit or market.',
  CLOCK_REGRESSION: 'Virtual time cannot move backwards.',
  // Added by ADR-0008 addendum (TASK-1.4): ledger integrity.
  DUPLICATE_FILL: 'This fill has already been applied to the ledger.',
  UNKNOWN_ACCOUNT: 'No ledger account exists for this actor.',
  // Added by ADR-0008 addendum (TASK-1.8): run orchestration.
  INVALID_SCENARIO: 'This scenario definition is not valid, so the round cannot start.',
  INVALID_STEP: 'Advance needs a whole number of events from 1 to 10000, or a virtual time that is not in the past.',
  INVALID_PHASE: 'This command is not allowed in the current phase of the round.',
  // Added by ADR-0008 addendum (TASK-1.9): replay.
  CORRUPTED_REPLAY: 'This replay log is malformed or does not fit the run it describes.',
  // Added by ADR-0008 addendum (TASK-4.3): after-run reveal.
  REVEAL_NOT_ALLOWED: 'Hidden information is shown only after the round ends, and only in scenarios that explain it.',
} as const;

export type DomainErrorCode = keyof typeof DOMAIN_ERROR_MESSAGES;

export interface DomainRejection {
  readonly code: DomainErrorCode;
  readonly message: string;
}
