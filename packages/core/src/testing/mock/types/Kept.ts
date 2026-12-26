import type { Fields } from "src/testing/mock/types/Fields";

/** One thing of the mock, with every field that anybody has asked for so far. */
export type Kept = {
  kind: string;
  id: unknown;
  fields: Fields;
  /** Whom it belongs to without a field for it, as the input said that it was made with: `{ folder: "folder_1" }`. */
  under: Fields;
  /** Its place among all. It only grows, so a long list can go on after it. */
  at: number;
};
