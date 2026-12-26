import type { Schema } from "src/contract/types/Schema";
import { CannotTravel } from "src/contract/zod/CannotTravel";
import { isSteadyDefault } from "src/contract/zod/isSteadyDefault";
import type { Json } from "src/contract/zod/types/Json";
import { z } from "zod";

/** What travels, as JSON Schema: the side of a schema that is read. */
export const toJsonSchema = (schema: Schema, what: string): Json => {
  try {
    const { "~standard": _, ...shape } = z.toJSONSchema(schema, {
      io: "input",
      override: ({ zodSchema: { _zod }, jsonSchema }) => {
        if ("defaultValue" in _zod.def && !isSteadyDefault(_zod.def)) {
          // A file that says another moment each time is never up to date.
          delete jsonSchema.default;
        }
      },
    });

    return shape;
  } catch (error) {
    throw new CannotTravel(what, error);
  }
};
