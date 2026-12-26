import type { Read } from "src/contract/types/internal/Read";
import type { Schema } from "src/contract/types/Schema";

/** As many fields as somebody can repair at once. */
const MOST = 100;

/** The names in a record belong to whoever sends them, and may be as long as the whole input. */
const LONGEST = 200;

/** Reads a value with a schema. Whatever does not fit comes back as the names of its fields. */
export const readWith = <Output>(
  schema: Schema<Output>,
  value: unknown,
): Read<Output> => {
  const read = schema.safeParse(value);

  if (read.success) {
    return { isRead: true, value: read.data };
  }

  return {
    isRead: false,
    fields: Object.fromEntries(
      read.error.issues
        .slice(0, MOST)
        .map(({ path, code }) => [
          path.map(String).join(".").slice(0, LONGEST) || "input",
          code,
        ]),
    ),
    error: read.error,
  };
};
