import type { D1Statement } from "src/types/D1Statement";
import type { Value } from "src/types/Value";

/** Writes that are saved together, or not at all. Nobody can read them before the end, the work itself included. */
export type D1Tx = {
  /** Adds statements of yours, from `prepare` of the same database. */
  run: (...writes: D1Statement[]) => void;
  /**
   * A question that has to find a row still when this is saved. If it finds none, somebody was faster, and the work is done again.
   * Whatever you read in here and decide by needs one. All of them run before any write.
   */
  check: (question: string, values?: Value[]) => void;
};
