import type { Hint } from "src/contract/types/Hint";
import type { CheckedWire } from "src/contract/types/internal/CheckedWire";
import type { ObjectSchema } from "src/contract/types/ObjectSchema";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";

/** Refuses data that would hide which failure it was. */
export type CheckedData<Data extends ObjectSchema> =
  "status" extends keyof OutputOfSchema<Data>
    ? Hint<'"status" is the name of the failure itself. Choose another name for this field'>
    : CheckedWire<Data>;
