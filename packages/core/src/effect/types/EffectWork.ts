import type { Kind } from "src/contract/types/Kind";
import type { EffectHandlerOf } from "src/effect/types/EffectHandlerOf";

/** The work of every operation, in the folders of the contract, as effects. They may need the services in `Needed`. */
export type EffectWork<T, Needed = never> = {
  [Name in keyof T]: T[Name] extends { kind: Kind }
    ? EffectHandlerOf<T[Name], Needed>
    : EffectWork<T[Name], Needed>;
};
