import type { Effect } from "effect";
import type { Answer } from "src/contract/types/Answer";
import type { Asked } from "src/contract/types/Asked";

/** Answers one request. It never fails, and whoever interrupts it stops the work and waits until it is over. */
export type EffectServe<Needed = never> = (
  operation: string,
  asked: Asked,
) => Effect.Effect<Answer, never, Needed>;
