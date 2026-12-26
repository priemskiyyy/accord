import type { Answer } from "src/contract/types/Answer";
import type { Kept } from "src/server/types/Kept";
import { expectSame } from "src/testing/store/expectSame";

/** What one of several equal requests may hear: this answer, or that it is still under way. */
export const expectHeard = (
  one: Kept | { status: "broke" },
  answer: Answer,
) => {
  if (one.status === "underWay") {
    return;
  }

  if (!("answer" in one)) {
    throw new Error(`One of the equal requests hears "${one.status}".`);
  }

  expectSame(one.answer, answer, "What one of them hears");
};
