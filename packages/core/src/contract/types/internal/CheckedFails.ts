import type { Hint } from "src/contract/types/Hint";

/** Refuses failures that nobody could tell from another one, or from the good answer. */
export type CheckedFails<Fails, Needs, Value> = [
  Extract<CodeOf<Fails>, StatusOf<Value>>,
] extends [never]
  ? [Clashing<Fails, FailsOfGuards<Needs>>] extends [never]
    ? [Doubled<Fails>] extends [never]
      ? unknown
      : Hint<`There are two failures with the name "${Doubled<Fails>}", and they are not the same`>
    : Hint<`A guard of this operation says "${Clashing<Fails, FailsOfGuards<Needs>>}" already, with other data`>
  : Hint<`The good answer can have the status "${Extract<CodeOf<Fails>, StatusOf<Value>>}" as well, so nobody could tell them apart. Choose another name`>;

type CodeOf<Fails> = Fails extends { code: infer Code extends string }[]
  ? Code
  : never;

/** What stands in the field `status` of a good answer, if it has one. */
type StatusOf<Value> = Value extends unknown
  ? "status" extends keyof Value
    ? Extract<Value["status"], string>
    : never
  : never;

type FailsOfGuards<Needs> = Needs extends { fails: (infer Fail)[] }[]
  ? Fail
  : never;

/** The names that this operation gives to two failures. */
type Doubled<Fails> = Fails extends { code: string }[]
  ? SharedName<Fails[number], Fails[number]>
  : never;

type SharedName<One, All> = One extends { code: infer Code extends string }
  ? [Extract<All, { code: Code }>] extends [One]
    ? never
    : Code
  : never;

/** The names that stand on both sides and mean two things. */
type Clashing<Fails, Others> = Fails extends (infer One)[]
  ? One extends { code: infer Code extends string; data: infer Data }
    ? Extract<Others, { code: Code }> extends { data: Data }
      ? never
      : Code
    : never
  : never;
