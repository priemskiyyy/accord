import type { ObjectSchema } from "src/contract/types/ObjectSchema";
import { z } from "zod";

/**
 * The same schema, that drops what it does not know instead of refusing it.
 *
 * A guard reads its part of an input that has more, and the data of a failure arrive beside its `status`. A strict schema would refuse both of them always.
 */
export const loosen = (schema: ObjectSchema) => {
  if (schema.def.catchall instanceof z.ZodNever) {
    return schema.strip();
  }

  return schema;
};
