import type { Answer } from "src/contract/types/Answer";
import type { RuntimeGives } from "src/server/types/internal/RuntimeGives";

/** `next` as the code sees it: it gives the answer that will leave. What comes after runs in this place. */
export type PlacedNext<Place> = ((
  gives: RuntimeGives,
  place: Place,
) => Promise<Answer>) & {
  anew: (gives: RuntimeGives, place: Place) => Promise<Answer>;
  replay: (kept: unknown) => Answer;
};
