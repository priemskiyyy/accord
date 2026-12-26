import type { OutputOf } from "src/contract/types/OutputOf";
import type { Shown } from "src/tanstack/types/Shown";

/** What a hook that reads gives to a screen. */
export type Asked<O, Value = OutputOf<O>> = Shown<O, Value> & {
  /** Asks once more: for a button beside a failure, or when somebody pulls the list down. It is over when the answer is there. */
  again: () => Promise<void>;
};
