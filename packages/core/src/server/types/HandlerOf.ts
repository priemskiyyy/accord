import type { AnswerOf } from "src/contract/types/AnswerOf";
import type { InputOf } from "src/contract/types/InputOf";
import type { Clear } from "src/contract/types/internal/Clear";
import type { OwnFail } from "src/contract/types/OwnFail";
import type { GivenTo } from "src/server/types/GivenTo";

/** The work of one operation: a checked input and what its guards gave, and out comes the answer or a failure of its own. */
export type HandlerOf<O> = (
  input: InputOf<O>,
  given: GivenTo<O>,
) => Promise<Clear<AnswerOf<O>, OwnFail<O>> | OwnFail<O>>;
