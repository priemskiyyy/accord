import type { Read } from "src/contract/types/internal/Read";
import type { Schema } from "src/contract/types/Schema";
import { readWith } from "src/contract/zod/readWith";
import { findTrap } from "src/server/findTrap";

/** Reads something that came from outside. */
export const readOutside = <Output>(
  schema: Schema<Output>,
  value: unknown,
): Read<Output> => {
  const trap = findTrap(value);

  if (trap !== null) {
    return {
      isRead: false,
      fields: { input: trap },
      error: new Error(`Accord: the input is ${trap}.`),
    };
  }

  return readWith(schema, value);
};
