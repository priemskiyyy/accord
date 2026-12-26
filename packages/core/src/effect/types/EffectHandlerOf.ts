import type { Effect } from "effect";
import type { AnswerOf } from "src/contract/types/AnswerOf";
import type { GuardOf } from "src/contract/types/GuardOf";
import type { InputOf } from "src/contract/types/InputOf";
import type { NameOf } from "src/contract/types/NameOf";
import type { OwnFail } from "src/contract/types/OwnFail";
import type { Given } from "src/effect/types/Given";

/** The work of one operation. It gets a checked input, and asks `given` for what the guards gave. */
export type EffectHandlerOf<O, Needed = never> = (
  input: InputOf<O>,
) => Effect.Effect<AnswerOf<O>, OwnFail<O>, Given<NameOf<GuardOf<O>>> | Needed>;
