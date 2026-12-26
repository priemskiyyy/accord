import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { Operation } from "src/contract/types/Operation";
import type { Schema } from "src/contract/types/Schema";

/** A long list, which comes a part at a time. */
export type AnyPages = Operation<
  "query",
  Schema,
  Schema,
  Failure[],
  Guard[],
  true
>;
