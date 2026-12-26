import type { Tree } from "src/contract/types/Tree";
import { runStress } from "src/testing/stress/runStress";
import type { RuntimeTrialOptions } from "src/testing/types/internal/RuntimeTrialOptions";
import type { Stressed } from "src/testing/types/Stressed";
import type { StressOptions } from "src/testing/types/StressOptions";

/**
 * Lets many devices ask at the same moment, over a network that loses things, and looks whether all that they hear can be true. It finds what `attack` cannot: what different requests do to each other.
 *
 * - Nothing breaks, nothing waits for ever, and nothing is said that the contract does not have.
 * - No write is lost to another one that began at the same time.
 * - A key has one answer, however often it is sent.
 * - Nobody sees what belongs to somebody else.
 * - An older version never comes after a newer one.
 * - What was answered is still there at the end.
 *
 * A server in the memory of the test is fast and has no races of a database. So give it the real one.
 *
 * @example
 * ```ts
 * const { found, took } = await stress(api, { create, samples, devices: 20 });
 *
 * expect(found).toEqual([]);
 * expect(took.most).toBeLessThan(200);
 * ```
 */
export function stress<T extends object, Person>(
  api: T,
  options: StressOptions<T, Person>,
): Promise<Stressed>;

export function stress(api: Tree, options: RuntimeTrialOptions) {
  return runStress(api, options);
}
