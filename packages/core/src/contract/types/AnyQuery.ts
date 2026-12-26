import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { Operation } from "src/contract/types/Operation";
import type { Schema } from "src/contract/types/Schema";

/** A read that comes whole. */
export type AnyQuery = Operation<
  "query",
  Schema,
  Schema,
  Failure[],
  Guard[],
  false
>;
