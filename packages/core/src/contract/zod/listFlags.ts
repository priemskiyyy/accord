import { listChecks } from "src/contract/zod/listChecks";
import { z } from "zod";

/** The flags that change what a pattern takes, one for each pattern in the order of JSON Schema, which leaves them out. */
export const listFlags = (schema: z.core.$ZodType) => {
  const patterns = listChecks(schema).flatMap((check) => {
    if (check instanceof z.core.$ZodCheckStringFormat) {
      return check._zod.def.pattern ?? [];
    }

    return [];
  });

  return [...new Set(patterns)].map(({ flags }) =>
    flags.replaceAll(/[^ims]/g, ""),
  );
};
