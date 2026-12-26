import type { Tree } from "src/contract/types/Tree";
import { runAttack } from "src/testing/attack/runAttack";
import type { Attacked } from "src/testing/types/Attacked";
import type { AttackOptions } from "src/testing/types/AttackOptions";
import type { RuntimeTrialOptions } from "src/testing/types/internal/RuntimeTrialOptions";

/**
 * Asks everything that a stranger, a neighbour, a bad network and a hurried client would. It knows nothing but the contract and one example of each input.
 *
 * It does not find a rule that is wrong, and not what two different requests do to each other at the same moment.
 *
 * @example
 * ```ts
 * const { found, skipped } = await attack(api, { create, samples });
 *
 * expect(found).toEqual([]);
 * expect(skipped).toEqual([]);
 * ```
 */
export function attack<T extends object, Person>(
  api: T,
  options: AttackOptions<T, Person>,
): Promise<Attacked>;

export function attack(api: Tree, options: RuntimeTrialOptions) {
  return runAttack(api, options);
}
