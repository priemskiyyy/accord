import type { Fields } from "src/testing/mock/types/Fields";

/** A thing in an answer. */
export type Seen = {
  kind: string;
  id: unknown;
  fields: Fields;
  /** The operation that answered with it. */
  path: string;
  /** The ids in the input. When one of those is gone, this thing may be gone as well. */
  from: unknown[];
};
