import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { Operation } from "src/contract/types/Operation";
import type { Schema } from "src/contract/types/Schema";

/** A write. */
export type AnyRequest = Operation<
  "request",
  Schema,
  Schema,
  Failure[],
  Guard[],
  false
>;
