import type { Ref } from "src/client/types/Ref";
import type { Operation } from "src/contract/types/Operation";

/** Every operation of a contract, in its place, together with its name. */
export type RefsOf<T> = {
  [Name in keyof T]: T[Name] extends Operation ? Ref<T[Name]> : RefsOf<T[Name]>;
};
