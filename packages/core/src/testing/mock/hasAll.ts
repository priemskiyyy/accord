import type { Fields } from "src/testing/mock/types/Fields";

/** Whether the fields of one are among those of the other. */
export const hasAll = (fields: Fields, some: Fields) =>
  Object.entries(some).every(([name, value]) => fields[name] === value);
