import type { Schema } from "src/contract/types/Schema";
import type { z } from "zod";

/** What a schema gives after it has read something. */
export type OutputOfSchema<One> = One extends Schema ? z.output<One> : unknown;
