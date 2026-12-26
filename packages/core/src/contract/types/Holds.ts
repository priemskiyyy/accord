/** Which thing an answer is, so that a write can show it everywhere at once. */
export type Holds = {
  /** Its name, the same in every operation: `"folder"`. */
  thing: string;
  /** The answer is one of them, a list of them, or the one that is gone. */
  as: "one" | "many" | "gone";
  /** The field that tells two of them apart. */
  id: string;
  /** The field that grows with every change. With it, an older answer never replaces a newer one. */
  version?: string;
};
