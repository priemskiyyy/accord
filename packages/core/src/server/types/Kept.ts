import type { Answer } from "src/contract/types/Answer";

/** What came of a request that may be sent again. With `again`, the answer is what was heard the first time. */
export type Kept =
  | { status: "done" | "again"; answer: Answer }
  | { status: "keyReused" }
  | { status: "underWay" };
