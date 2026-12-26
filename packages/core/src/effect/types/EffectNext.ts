import type { Effect } from "effect";
import type { Answered } from "src/server/types/Answered";

/** Goes on to the next guard, or to the work. It takes what this guard gives, and is run once. Whatever is provided to it, the work has as well. */
export type EffectNext<Gives> = ((gives: Gives) => Effect.Effect<Answered>) & {
  /** Goes on once more, after nothing of what was done before was saved. */
  anew: (gives: Gives) => Effect.Effect<Answered>;
  /** Gives an answer that was kept before. It is held against the contract again. */
  replay: (kept: unknown) => Answered;
};
