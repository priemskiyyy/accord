import type { AskOf } from "src/contract/types/AskOf";

/** The input does not fit. Each field says what is wrong with it: `{ name: "too_small" }`. A field inside of another one is `"address.city"`, and `input` is the whole. */
export type Invalid<O> = {
  status: "invalid";
  fields: { [Name in FieldOf<AskOf<O>>]?: string } & {
    [place: string]: string | undefined;
  };
};

type FieldOf<Input> = Input extends unknown ? keyof Input & string : never;
