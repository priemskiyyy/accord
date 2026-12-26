import { toParts } from "src/contract/utils/toParts";
import { z } from "zod";

/** The schema behind `optional()`, `nullable()` and `default()`. */
const unwrap = (schema: unknown): unknown => {
  if (
    schema instanceof z.ZodOptional ||
    schema instanceof z.ZodNullable ||
    schema instanceof z.ZodDefault
  ) {
    return unwrap(schema.unwrap());
  }

  return schema;
};

/** The fields of an object, each with its schema as somebody wrote it: the very same one that stands in another object as well. Of a thing that is one of several kinds, the fields of all of them. */
export const findFields = (
  schema: unknown,
): { name: string; schema: unknown }[] => {
  if (schema instanceof z.ZodUnion) {
    return schema.options.flatMap(findFields);
  }

  if (!(schema instanceof z.ZodObject)) {
    return [];
  }

  return toParts(schema.shape).map(([name, field]) => ({
    name,
    schema: unwrap(field),
  }));
};
