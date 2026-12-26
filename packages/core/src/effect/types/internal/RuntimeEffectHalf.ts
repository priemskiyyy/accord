import type { Effect } from "effect";
import type { Answer } from "src/contract/types/Answer";
import type { RuntimeGives } from "src/server/types/internal/RuntimeGives";
import type { RuntimeTold } from "src/server/types/internal/RuntimeTold";

/** The half of a guard as the code sees it. */
export type RuntimeEffectHalf = (
  told: RuntimeTold & RuntimeGives,
  next: ((gives: RuntimeGives) => Effect.Effect<Answer, never, unknown>) & {
    anew: (gives: RuntimeGives) => Effect.Effect<Answer, never, unknown>;
    replay: (kept: unknown) => Answer;
  },
) => Effect.Effect<unknown, unknown, unknown>;
