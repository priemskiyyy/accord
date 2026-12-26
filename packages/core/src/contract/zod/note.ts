import { NOTES } from "src/contract/zod/NOTES";
import { toTexts } from "src/contract/zod/toTexts";
import type { Json } from "src/contract/zod/types/Json";

/** Writes checks beside those that a JSON Schema has already. */
export const note = (json: Json, checks: string[]): Json => {
  const all = [...toTexts(json[NOTES.checks]), ...checks];

  if (all.length === 0) {
    return json;
  }

  return { ...json, [NOTES.checks]: all };
};
