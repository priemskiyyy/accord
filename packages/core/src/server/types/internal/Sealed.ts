import type { Answer } from "src/contract/types/Answer";

/** What may leave, or why it may not. */
export type Sealed =
  { isSealed: true; answer: Answer } | { isSealed: false; error: Error };
