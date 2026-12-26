import type { ObjectSchema } from "src/contract/types/ObjectSchema";
import type { Schema } from "src/contract/types/Schema";
import { z } from "zod";

/** What goes in and comes out of a long list. */
export const createPagesSchemas = (input: ObjectSchema, item: Schema) => ({
  input: input.safeExtend({ cursor: z.string().nullable().default(null) }),
  output: z.object({ items: z.array(item), next: z.string().nullable() }),
});
