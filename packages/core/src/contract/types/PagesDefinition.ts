import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { Hint } from "src/contract/types/Hint";
import type { CheckedFails } from "src/contract/types/internal/CheckedFails";
import type { CheckedNeeds } from "src/contract/types/internal/CheckedNeeds";
import type { CheckedWire } from "src/contract/types/internal/CheckedWire";
import type { HoldsFor } from "src/contract/types/internal/HoldsFor";
import type { ObjectSchema } from "src/contract/types/ObjectSchema";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";
import type { Schema } from "src/contract/types/Schema";

/** What `pages()` is told. */
export type PagesDefinition<
  Input extends ObjectSchema,
  Item extends Schema,
  Fails extends Failure[],
  Needs extends Guard[],
> = {
  /** Both sides read it with the same schema. The cursor is added to it. */
  input: Input &
    CheckedWire<Input> &
    ("cursor" extends FieldsOf<OutputOfSchema<Input>>
      ? Hint<'"cursor" is added by `pages`. Take it out of input'>
      : unknown);
  /** One of the things in the list. */
  item: Item & CheckedWire<Item>;
  /** The failures of this operation. Those of its guards come by themselves, and so does `invalid`. */
  fails: Fails & CheckedFails<Fails, Needs, unknown>;
  /** The guards, from the outside to the inside. The first one is a door, or `anyone`. */
  needs: Needs & CheckedNeeds<Needs, "query", OutputOfSchema<Input>>;
  /** The other folders that this is made of: `["folders"]`. A write there asks this again. */
  from?: string[];
  /** Which thing an item is, so that a write can show it here at once. */
  holds?: HoldsFor<OutputOfSchema<Item>[], never>;
};

/** Without fields, Zod says that every name could be one, and holds nothing. */
type FieldsOf<Value> = string extends keyof Value ? never : keyof Value;
