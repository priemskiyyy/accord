import type { Schema } from "src/contract/types/Schema";

/** Values that may become more. An app that is older than one of them reads it as `unknown`. */
export type OpenSchema<Value extends string> = Schema<
  Value | "unknown",
  Value | "unknown"
>;
