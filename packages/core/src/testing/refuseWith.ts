import type { Force } from "src/testing/types/Force";

/**
 * The same guards, and one of them refuses whatever comes. `attack` sees every refusal this way.
 *
 * @example
 * ```ts
 * create: async (force) => ({
 *   serve: serve(api, { guards: refuseWith(guards, force), work }),
 *   // ...
 * });
 * ```
 */
export const refuseWith = <Guards extends object>(
  guards: Guards,
  force: Force | null,
): Guards => {
  if (force === null) {
    return guards;
  }

  return { ...guards, [force.guard]: async () => force.said };
};
