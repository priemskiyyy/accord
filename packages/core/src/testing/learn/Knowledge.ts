import type { Schema } from "src/contract/types/Schema";

/** What the contract says about the answer of an operation. */
export type Knowledge = {
  /** The things in its answer, or nothing when it holds none. */
  held: {
    kind: string;
    as: "one" | "many" | "gone";
    id: string;
    version: string | null;
    /** The schema of one of them, as this operation shows it. */
    schema: Schema;
    /** The schema of the operation that shows the most of it. A list often says less of a thing than there is. */
    whole: Schema;
  } | null;
  /** The field of the input that says which thing it is about. */
  own: string | null;
  /** The fields of the input that say whom it belongs to. */
  links: { field: string; kind: string }[];
};
