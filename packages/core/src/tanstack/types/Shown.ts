import type { Said } from "src/client/types/Said";
import type { OutputOf } from "src/contract/types/OutputOf";

/** What a screen matches. */
export type Shown<O, Value = OutputOf<O>> =
  | { status: "pending" }
  /** `isOld` when the last try brought nothing, so this is from before. */
  | { status: "ok"; value: Value; isOld: boolean }
  | Exclude<Said<O>, { status: "ok" }>;
