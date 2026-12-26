import { Effect } from "effect";

/**
 * Fails with a refusal or a failure of the contract. It is `Effect.fail`, and TypeScript remembers which `status` it was.
 *
 * @example
 * ```ts
 * if (user === undefined) {
 *   return yield* refuse({ status: "signedOut" });
 * }
 * ```
 */
export const refuse = <const Refusal extends { status: string }>(
  refusal: Refusal,
) => Effect.fail(refusal);
