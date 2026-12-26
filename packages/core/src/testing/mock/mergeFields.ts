import type { Schema } from "src/contract/types/Schema";
import { readWith } from "src/contract/zod/readWith";
import { toFields } from "src/testing/mock/toFields";
import type { Fields } from "src/testing/mock/types/Fields";

/** What the schemas know of these fields, or nothing when one of them does not allow it. */
const readAll = (schemas: Schema[], fields: Fields) => {
  const known = new Set<string>();

  for (const schema of schemas) {
    const read = readWith(schema, fields);

    if (!read.isRead) {
      return null;
    }

    for (const name of Object.keys(toFields(read.value))) {
      known.add(name);
    }
  }

  return known;
};

/** Writes the fields into a thing that its schemas know and allow. All of them at once, as two may belong together, and one by one when that does not fit. */
export const mergeFields = (schemas: Schema[], thing: Fields, more: Fields) => {
  // A thing that has not been seen by every operation yet does not have the fields of all.
  const kept = schemas.filter((schema) => readWith(schema, thing).isRead);

  const write = (into: Fields, one: Fields) => {
    const next = { ...into, ...one };
    const known = readAll(kept, next);

    if (known === null) {
      return null;
    }

    return Object.fromEntries(
      Object.entries(next).filter(([name]) => name in into || known.has(name)),
    );
  };

  const all = write(thing, more);

  if (all !== null) {
    return all;
  }

  return Object.entries(more).reduce<Fields>(
    (before, [name, value]) => write(before, { [name]: value }) ?? before,
    thing,
  );
};
