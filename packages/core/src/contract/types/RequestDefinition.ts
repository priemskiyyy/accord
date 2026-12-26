import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { CheckedFails } from "src/contract/types/internal/CheckedFails";
import type { CheckedNeeds } from "src/contract/types/internal/CheckedNeeds";
import type { CheckedSoon } from "src/contract/types/internal/CheckedSoon";
import type { CheckedWire } from "src/contract/types/internal/CheckedWire";
import type { HoldsFor } from "src/contract/types/internal/HoldsFor";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";
import type { Schema } from "src/contract/types/Schema";

/** What `request()` is told. */
export type RequestDefinition<
  Input extends Schema<object>,
  Output extends Schema,
  Fails extends Failure[],
  Needs extends Guard[],
  Soon = object,
> = {
  /** Both sides read it with the same schema. */
  input: Input & CheckedWire<Input>;
  /** Only what stands here leaves the server. */
  output: Output & CheckedWire<Output>;
  /** The failures of this operation. Those of its guards come by themselves, and so does `invalid`. */
  fails: Fails & CheckedFails<Fails, Needs, OutputOfSchema<Output>>;
  /** The guards, from the outside to the inside. The first one is a door, or `anyone`. */
  needs: Needs & CheckedNeeds<Needs, "request", OutputOfSchema<Input>>;
  /** Which thing the answer is, so that every query that shows it has it at once. */
  holds?: HoldsFor<OutputOfSchema<Output>, "one" | "gone">;
  /** Being sent twice does no harm, so the client may do it. Otherwise it needs `once`, or is sent a single time. */
  twice?: "harmless";
  /** What is shown before the server has answered. It is taken back when the write fails. It needs `holds`, to know where. */
  soon?: (
    input: OutputOfSchema<Input>,
  ) => Soon & CheckedSoon<Soon, OutputOfSchema<Output>>;
};
