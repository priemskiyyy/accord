import type { Effect } from "effect";

/** The work of one operation as the code sees it. */
export type RuntimeEffectHandler = (
  input: unknown,
) => Effect.Effect<unknown, unknown, unknown>;
