import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { CheckedFails } from "src/contract/types/internal/CheckedFails";
import type { CheckedNeeds } from "src/contract/types/internal/CheckedNeeds";
import type { CheckedWire } from "src/contract/types/internal/CheckedWire";
import type { HoldsFor } from "src/contract/types/internal/HoldsFor";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";
import type { Schema } from "src/contract/types/Schema";

/** What `query()` is told. */
export type QueryDefinition<
  Input extends Schema<object>,
  Output extends Schema,
  Fails extends Failure[],
  Needs extends Guard[],
> = {
  /** Both sides read it with the same schema. */
  input: Input & CheckedWire<Input>;
  /** Only what stands here leaves the server. */
  output: Output & CheckedWire<Output>;
  /** The failures of this operation. Those of its guards come by themselves, and so does `invalid`. */
  fails: Fails & CheckedFails<Fails, Needs, OutputOfSchema<Output>>;
  /** The guards, from the outside to the inside. The first one is a door, or `anyone`. */
  needs: Needs & CheckedNeeds<Needs, "query", OutputOfSchema<Input>>;
  /** The other folders that this is made of: `["folders"]`. A write there asks this again. */
  from?: string[];
  /** Which thing the answer is, so that a write can show it here at once. */
  holds?: HoldsFor<OutputOfSchema<Output>, "one">;
};
