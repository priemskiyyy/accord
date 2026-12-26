import type { Fields } from "src/contract/types/Fields";

/** What came of reading a value with a schema. */
export type Read<Output> =
  | { isRead: true; value: Output }
  | { isRead: false; fields: Fields; error: Error };
