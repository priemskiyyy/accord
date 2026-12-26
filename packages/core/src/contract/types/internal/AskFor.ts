import type { Flat } from "src/contract/types/internal/Flat";

/**
 * What a schema gives, where a field with a default may be missing.
 *
 * What it takes is not enough: there, an id is any text. So only the question which fields may be missing goes to that side.
 */
export type AskFor<Taken, Given> = [Taken] extends [Given]
  ? Given
  : Given extends string | number | boolean | null | undefined
    ? Given
    : AskForFields<SameAs<Taken, Given>, Given>;

/** Of several forms, the one that has led to this result. */
type SameAs<Taken, Given> = Taken extends unknown
  ? Given extends Taken
    ? Taken
    : never
  : never;

type AskForFields<Taken, Given> = [Taken] extends [never]
  ? Given
  : [DefaultNames<Taken, Given>] extends [never]
    ? Same<Taken, Given>
    : Flat<
        Same<Taken, Omit<Given, DefaultNames<Taken, Given>>> &
          Partial<
            Same<Taken, Pick<Given, DefaultNames<Taken, Given> & keyof Given>>
          >
      >;

/** Every field, or every item of a list, once more by the same rule. */
type Same<Taken, Given> = {
  [Name in keyof Given]: Name extends keyof Taken
    ? AskFor<Taken[Name], Given[Name]>
    : Given[Name];
};

/** The fields that may be missing when it is sent, and never are when it was read. */
type DefaultNames<Taken, Given> = Given extends unknown[]
  ? never
  : {
      [Name in keyof Taken & keyof Given]: undefined extends Taken[Name]
        ? undefined extends Given[Name]
          ? never
          : Name
        : never;
    }[keyof Taken & keyof Given];
