import { listChecks } from "src/contract/zod/listChecks";
import { nameChange } from "src/contract/zod/nameChange";
import { nameFormat } from "src/contract/zod/nameFormat";
import { toText } from "src/contract/zod/toText";
import type { Side } from "src/contract/zod/types/Side";
import { z } from "zod";

/** The checks that JSON Schema has a word for. */
const READABLE = new Set([
  "less_than",
  "greater_than",
  "multiple_of",
  "number_format",
  "bigint_format",
  "min_length",
  "max_length",
  "length_equals",
  "string_format",
]);

const nameOne = (check: z.core.$ZodCheck) => {
  if (check instanceof z.core.$ZodCheckOverwrite) {
    return [nameChange(check._zod.def.tx.toString())];
  }

  if (check instanceof z.core.$ZodCustom) {
    return [`refused by ${toText(check._zod.def.fn.toString())}`];
  }

  if (READABLE.has(check._zod.def.check)) {
    return nameFormat(check);
  }

  // `superRefine` hides the function of the app behind one of Zod. So a new one is seen, and one that was changed is not.
  return [`refused by ${toText(check._zod.check.toString())}`];
};

/** JSON Schema has room for one step, and here are the others. */
const nameSteps = (checks: z.core.$ZodCheck[]) =>
  checks
    .filter((check) => check instanceof z.core.$ZodCheckMultipleOf)
    .slice(1)
    .map((check) => `refused by steps of ${check._zod.def.value}`);

/** JSON Schema names only the last format. One before it that has no pattern would be forgotten. */
const nameFormats = (checks: z.core.$ZodCheck[]) =>
  checks
    .filter((check) => check instanceof z.core.$ZodCheckStringFormat)
    .slice(0, -1)
    .flatMap((check) => {
      const { pattern, format } = check._zod.def;

      if (pattern !== undefined) {
        return [];
      }

      return [`refused by format ${format}`];
    });

const nameKind = (schema: z.core.$ZodType) => {
  if (schema instanceof z.core.$ZodXor) {
    return ["refused by two of its kinds that fit at once"];
  }

  return [];
};

/** What the checks of a schema do that JSON Schema has no word for. */
export const nameChecks = (schema: z.core.$ZodType, side: Side) => {
  const checks = listChecks(schema);

  const last = checks
    .map((check) => check instanceof z.core.$ZodCheckOverwrite)
    .lastIndexOf(false);

  // To somebody who sends, a change says something only when a check comes after it.
  const heard = side === "read" ? checks.slice(0, last + 1) : checks;

  return [
    ...nameKind(schema),
    ...heard.flatMap(nameOne),
    ...nameFormats(checks),
    ...nameSteps(checks),
  ];
};
