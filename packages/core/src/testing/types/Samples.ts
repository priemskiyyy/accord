import type { AskOf } from "src/contract/types/AskOf";
import type { Kind } from "src/contract/types/Kind";

/** One example of an input for every operation, made by the person who asks. A missing one does not compile. */
export type Samples<T, Person> = {
  [Name in keyof T]: T[Name] extends { kind: Kind }
    ? (me: Person) => AskOf<T[Name]> | Promise<AskOf<T[Name]>>
    : Samples<T[Name], Person>;
};
