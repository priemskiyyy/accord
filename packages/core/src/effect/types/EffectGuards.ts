import type { Every } from "src/contract/types/Every";
import type { GuardOf } from "src/contract/types/GuardOf";
import type { NameOf } from "src/contract/types/NameOf";
import type { EffectHalfOf } from "src/effect/types/EffectHalfOf";

/** The server's half of every guard that the contract names, as effects. They may need the services in `Needed`. */
export type EffectGuards<T, Needed = never, All = GuardOf<Every<T>>> = {
  [Name in Exclude<NameOf<All>, "anyone">]: EffectHalfOf<
    Extract<All, { name: Name }>,
    Needed
  >;
};
