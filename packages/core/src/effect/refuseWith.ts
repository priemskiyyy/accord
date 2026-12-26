import { Effect } from "effect";

/**
 * The same guards, and one of them refuses whatever comes. `attack` from `/testing` sees every refusal this way.
 *
 * @example
 * ```ts
 * create: async (force) => ({
 *   serve: toPromise(serve(api, { guards: refuseWith(guards, force), work })),
 *   // ...
 * });
 * ```
 */
export const refuseWith = <Guards extends object>(
  guards: Guards,
  force: { guard: string; said: { status: string } } | null,
): Guards => {
  if (force === null) {
    return guards;
  }

  return { ...guards, [force.guard]: () => Effect.fail(force.said) };
};
