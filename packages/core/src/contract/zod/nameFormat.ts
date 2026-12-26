import { toText } from "src/contract/zod/toText";
import { z } from "zod";

/** What a format looks at beside its pattern. */
export const nameFormat = (check: z.core.$ZodCheck) => {
  if (check instanceof z.core.$ZodURL) {
    const { protocol, hostname } = check._zod.def;

    return Object.entries({ protocol, hostname }).flatMap(([name, rule]) => {
      if (rule === undefined) {
        return [];
      }

      return [`refused by ${name} ${rule}`];
    });
  }

  if (check instanceof z.core.$ZodJWT) {
    const { alg = null } = check._zod.def;

    if (alg === null) {
      return [];
    }

    return [`refused by alg ${alg}`];
  }

  if (check instanceof z.core.$ZodCustomStringFormat) {
    const { pattern, format, fn } = check._zod.def;

    if (pattern !== undefined) {
      return [];
    }

    return [`refused by ${format} ${toText(fn.toString())}`];
  }

  return [];
};
