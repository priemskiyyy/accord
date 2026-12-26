import type { FailOf } from "src/contract/types/FailOf";

/** The failures that an operation names itself, or that a guard names, as somebody hears them. */
export type OwnFail<One> = One extends { fails: (infer Fail)[] }
  ? FailOf<Fail>
  : never;
