import type { Hint } from "src/contract/types/Hint";
import type { ReservedCode } from "src/contract/types/internal/ReservedCode";

/** Refuses a name that an answer can have already, or that nobody could match. */
export type CheckedCode<Code extends string> = string extends Code
  ? Hint<"Write the name out right here, or nobody knows which failures there are">
  : [Extract<Code, ReservedCode>] extends [never]
    ? unknown
    : Hint<`"${Extract<Code, ReservedCode>}" is an answer of every operation already. Choose another name`>;
