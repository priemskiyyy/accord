import type { Answer } from "src/contract/types/Answer";
import type { RuntimeGives } from "src/server/types/internal/RuntimeGives";

/** `next` as the code sees it: it gives the answer that will leave. */
export type RuntimeNext = ((gives: RuntimeGives) => Promise<Answer>) & {
  anew: (gives: RuntimeGives) => Promise<Answer>;
  replay: (kept: unknown) => Answer;
};
