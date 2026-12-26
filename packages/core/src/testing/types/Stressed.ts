import type { Took } from "src/testing/types/Took";

/** What came out under stress. */
export type Stressed = {
  /** What is wrong, in words, each only once. Expect it to be empty. */
  found: string[];
  /** How many questions were answered. */
  asked: number;
  /** How many of them in a second. */
  perSecond: number;
  took: Took;
  /** The same for each operation, and how often it said what. Look here whether everything was tried: an operation that always refuses proves little. */
  operations: {
    [path: string]: {
      asked: number;
      took: Took;
      said: { [status: string]: number };
    };
  };
};
