import type { Kind } from "src/contract/types/Kind";
import type { HandlerOf } from "src/server/types/HandlerOf";

/** The work of every operation, in the folders of the contract. A missing one does not compile. */
export type Work<T> = {
  [Name in keyof T]: T[Name] extends { kind: Kind }
    ? HandlerOf<T[Name]>
    : Work<T[Name]>;
};
