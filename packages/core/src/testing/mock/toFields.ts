import { isFields } from "src/contract/utils/isFields";
import type { Fields } from "src/testing/mock/types/Fields";

/** The fields of a value, and none when it has none. */
export const toFields = (value: unknown): Fields => {
  if (isFields(value)) {
    return value;
  }

  return {};
};
