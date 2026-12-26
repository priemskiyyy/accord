import type { Hint } from "src/contract/types/Hint";
import type { GuardInput } from "src/server/types/GuardInput";

/** Refuses a gift that the guards after this one would never see, as they are told something else by that name. */
export type CheckedGives<Gives> = [
  Extract<keyof Gives, keyof GuardInput<null, null, null>>,
] extends [never]
  ? Gives
  : Hint<`Every guard is told something named "${Extract<keyof Gives, keyof GuardInput<null, null, null>>}" already. Choose another name in \`interface Gives\``>;
