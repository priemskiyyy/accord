import type { Every } from "src/contract/types/Every";
import type { GuardOf } from "src/contract/types/GuardOf";

/** Every guard of a contract, as one union. */
export type AllGuards<T> = GuardOf<Every<T>>;
