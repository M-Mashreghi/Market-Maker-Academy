/**
 * Stable English terminology (TASK-8.1.1). One spelling per concept, US
 * English, as listed in docs/COPY_REFERENCE.md. `src/test/english-copy.test.ts`
 * fails when a variant appears in shipped copy or content, so this list is
 * the single place to change a term.
 */
export interface Term {
  /** The spelling to use. */
  readonly use: string;
  /** Variants that must not appear in player-facing text. */
  readonly avoid: readonly RegExp[];
}

export const TERMS: readonly Term[] = [
  { use: 'profit or loss', avoid: [/\bP&L\b/, /\bPnL\b/, /\bprofit and loss\b/i] },
  { use: 'midprice', avoid: [/\bmid-price\b/i, /\bmid price\b/i] },
  { use: 'canceled / canceling', avoid: [/\bcancelled\b/i, /\bcancelling\b/i] },
  // "market-maker" and "adverse-selection" stay correct as compound modifiers ("adverse-selection risk").
  { use: 'market maker', avoid: [/\bmarketmaker\b/i] },
  // Lab and lesson ids such as "order-book" are identifiers, so only the one-word spelling is refused.
  { use: 'order book', avoid: [/\bOrderbook\b/, /\bthe orderbook\b/i] },
  { use: 'behavior / color', avoid: [/\bbehaviour\b/i, /\bcolour\b/i] },
  { use: 'log in / sign in (never needed)', avoid: [/\blogin required\b/i, /\bsign up to\b/i] },
];

/**
 * Claims the product never makes (ENGLISH_STYLE_GUIDE.md, PRODUCT.md). A
 * match is allowed only when it is denied just before it ("no", "not",
 * "never", "without", "nor"), as in "there is no global ranking".
 */
export const FORBIDDEN_CLAIMS: readonly RegExp[] = [/guaranteed (profit|returns?|win)/gi, /risk-free (profit|returns?)/gi, /verified (rank|ranking|score|result)/gi, /global (rank|ranking|leaderboard)/gi, /\byou will (win|profit|make money)\b/gi];

const DENIAL = /\b(no|not|never|without|nor|un)\b[^.!?]{0,40}$/i;

/** Every forbidden claim in `text` that is not denied just before it. */
export function claimsIn(text: string): string[] {
  const found: string[] = [];
  for (const pattern of FORBIDDEN_CLAIMS) {
    for (const m of text.matchAll(pattern)) {
      if (!DENIAL.test(text.slice(Math.max(0, m.index - 60), m.index))) found.push(m[0]);
    }
  }
  return found;
}

/** Placeholder text that must never ship. */
export const PLACEHOLDERS: readonly RegExp[] = [/\bTODO\b/, /\bTBD\b/, /\bFIXME\b/, /lorem ipsum/i, /\bundefined\b/, /\bNaN\b/, /\[object Object\]/];
