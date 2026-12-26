import type { Every } from "src/contract/types/Every";
import type { GuardOf } from "src/contract/types/GuardOf";
import type { NameOf } from "src/contract/types/NameOf";
import type { HalfOf } from "src/server/types/HalfOf";

/** The server's half of every guard that the contract names. A missing one does not compile. */
export type Guards<T, All = GuardOf<Every<T>>> = {
  [Name in Exclude<NameOf<All>, "anyone">]: HalfOf<
    Extract<All, { name: Name }>
  >;
};
