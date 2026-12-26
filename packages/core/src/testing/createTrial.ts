import type { PathOf } from "src/contract/types/PathOf";
import type { Tree } from "src/contract/types/Tree";
import { runAttack } from "src/testing/attack/runAttack";
import { runStress } from "src/testing/stress/runStress";
import type { RuntimeTrialOptions } from "src/testing/types/internal/RuntimeTrialOptions";
import type { StressOptions } from "src/testing/types/StressOptions";
import type { Trial } from "src/testing/types/Trial";

/** What nobody has said does not take away what the trial says. */
const merge = (
  options: RuntimeTrialOptions,
  more: Partial<RuntimeTrialOptions>,
) => ({
  ...options,
  ...Object.fromEntries(
    Object.entries(more).filter(([, value]) => value !== undefined),
  ),
});

/**
 * What `attack` and `stress` have to know, said once: for your tests, and for `accord attack` and `accord stress` in a terminal.
 *
 * @example
 * ```ts
 * // accord.trial.ts
 * export default createTrial(api, { create, samples });
 * ```
 */
export function createTrial<T extends object, Person>(
  api: T,
  options: StressOptions<T, Person>,
): Trial<PathOf<T>>;

export function createTrial(api: Tree, options: RuntimeTrialOptions): Trial {
  return {
    attack: async (more = {}) => runAttack(api, merge(options, more)),
    stress: async (more = {}) => runStress(api, merge(options, more)),
  };
}
