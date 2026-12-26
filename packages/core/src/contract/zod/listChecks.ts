import { z } from "zod";

/** Every check of a schema. One that is a format is the first of its own. */
export const listChecks = (schema: z.core.$ZodType) => {
  const { checks = [] } = schema._zod.def;

  if (schema instanceof z.core.$ZodCheck) {
    return [schema, ...checks];
  }

  return checks;
};
