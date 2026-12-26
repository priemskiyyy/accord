import type { Register } from "src/client";

/** The refusals that the app answers in one place, as `interface Register` says. */
export type Refused = Register extends { refused: infer Codes extends string }
  ? Codes
  : never;
