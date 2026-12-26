import { isFields } from "@priemskiyyy/accord/tools";
import type { Json } from "src/generate/types/Json";

/** The fields of something in JSON, and none of what has no fields. */
export const toFields = (json: unknown): Json => {
  if (!isFields(json)) {
    return {};
  }

  return json;
};
