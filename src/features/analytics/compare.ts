/**
 * Comparing two finished runs (TASK-6.5.2). Two runs are compared only when
 * they ran the same rules: the same scenario id and version and the same
 * engine version. Anything else is refused with the difference named, because
 * the numbers would not mean the same thing.
 */
/** The fields that decide whether two runs ran the same rules (a run result and a replay record both have them). */
export interface RunRules {
  readonly engineVersion: string;
  readonly scenarioId: string;
  readonly scenarioVersion: number;
  readonly seed: string;
}

export type Compatibility = { readonly ok: true; readonly sameSeed: boolean } | { readonly ok: false; readonly reason: string };

export function compatibility(a: RunRules, b: RunRules): Compatibility {
  if (a.engineVersion !== b.engineVersion) return { ok: false, reason: `These runs used different engine versions (${a.engineVersion} and ${b.engineVersion}), so their numbers are not comparable.` };
  if (a.scenarioId !== b.scenarioId) return { ok: false, reason: `These runs are from different scenarios (${a.scenarioId} and ${b.scenarioId}).` };
  if (a.scenarioVersion !== b.scenarioVersion) return { ok: false, reason: `These runs used different versions of scenario ${a.scenarioId} (${a.scenarioVersion} and ${b.scenarioVersion}).` };
  return { ok: true, sameSeed: a.seed === b.seed };
}
