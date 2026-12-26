import type { Answer } from "src/contract/types/Answer";
import type { Kept } from "src/server/types/Kept";

/**
 * Where the answers of `once` and the counts of `limit` are. The work and its answer are saved in one transaction: either both are there or none, and then the same key begins again. So there is no half-done key that somebody has to clean up after a server died.
 *
 * `testStore` from `/testing` holds one against its laws.
 */
export type Store<Tx> = {
  /** Does the work once for each key. `input` is a hash of what was sent, and says only whether it was the same. An answer whose `http` is not 200 is a refusal: nothing of the work is saved then, and the key is free again. */
  once: (
    asked: { key: string; input: string },
    work: (tx: Tx) => Promise<Answer>,
  ) => Promise<Kept>;
  /** Counts one more, or says when there is room again, in milliseconds since 1970. `long` is in milliseconds. */
  limit: (asked: {
    name: string;
    most: number;
    long: number;
  }) => Promise<number | null>;
  /** Forgets the answers that are older than this, and says how many. A day is long enough. */
  forget: (before: Date) => Promise<number>;
};
