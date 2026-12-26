import type { Schema } from "src/contract/types/Schema";
import { z } from "zod";

const unwrapList = (schema: unknown): Schema | null => {
  const item: unknown = schema instanceof z.ZodArray ? schema.unwrap() : null;

  if (item instanceof z.ZodType) {
    return item;
  }

  return null;
};

/** The schema of one, in a schema of many: of a list, or of a part of a long one. */
export const findItem = (schema: Schema) => {
  if (schema instanceof z.ZodObject) {
    return unwrapList(schema.shape["items"]);
  }

  return unwrapList(schema);
};
