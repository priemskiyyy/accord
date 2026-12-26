import type { Schema } from "src/contract/types/Schema";

/** Makes a value that a schema allows, with the fields that somebody has said. The `make` of a scene of Faux is one. */
export type Make = (
  schema: Schema,
  said?: { [field: string]: unknown },
) => unknown;
