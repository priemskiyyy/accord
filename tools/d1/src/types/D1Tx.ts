import type { Query } from "src/types/Query";
import type { Value } from "src/types/Value";
import type { Write } from "src/types/Write";

/** Writes that are saved together, or not at all. Nobody can read them before the end, this transaction included. */
export type D1Tx = {
  /** Adds writes of yours. */
  run: (...writes: Write[]) => void;
  /**
   * A question that has to find a row still when this is saved. If it finds none, somebody was faster, and the work is done again.
   * Whatever you read in here and decide by needs one. All of them run before any write.
   */
  check: (question: Query | string, values?: Value[]) => void;
  /** For libraries: what they have asked for in here so far, because nobody can read it yet. */
  memo: <Kept>(key: string, make: () => Kept) => Kept;
};
