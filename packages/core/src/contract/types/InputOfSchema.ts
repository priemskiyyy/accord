import type { Schema } from "src/contract/types/Schema";
import type { z } from "zod";

/** What a schema takes. */
export type InputOfSchema<One> = One extends Schema ? z.input<One> : unknown;
