import type { Fields } from "src/testing/mock/types/Fields";

/** The named fields, as far as somebody has said something in them. */
export const pickSaid = (fields: Fields, names: string[]): Fields =>
  Object.fromEntries(
    names.flatMap((name) => {
      const value = fields[name];

      if (value === undefined || value === null) {
        return [];
      }

      return [[name, value]];
    }),
  );
