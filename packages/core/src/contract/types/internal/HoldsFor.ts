/** Which thing an answer is, with the names of its own fields. */
export type HoldsFor<Value, Single extends "one" | "gone"> =
  | HoldsAs<Value, Single>
  | (Value extends (infer Item)[] ? HoldsAs<Item, "many"> : never);

type HoldsAs<Item, As extends string> = {
  /** Its name, the same in every operation: `"folder"`. */
  thing: string;
  /** The answer is `one` of them, `many`, or the one that is `gone`. */
  as: As;
  /** The field that tells two of them apart. */
  id: FieldOf<Item, string | number>;
  /** The field that grows with every change. With it, an older answer never replaces a newer one. */
  version?: FieldOf<Item, string | number>;
};

/** The fields whose value is one of these. */
type FieldOf<Item, Wanted> = {
  [
    Name in keyof NonNullable<Item> & string
  ]: NonNullable<Item>[Name] extends Wanted ? Name : never;
}[keyof NonNullable<Item> & string];
