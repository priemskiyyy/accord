import type { Schema } from "src/contract/types/Schema";
import { readWith } from "src/contract/zod/readWith";
import type { Held } from "src/testing/learn/Held";
import { describeFields } from "src/testing/mock/describeFields";
import { mergeFields } from "src/testing/mock/mergeFields";
import { toFields } from "src/testing/mock/toFields";
import type { Fields } from "src/testing/mock/types/Fields";
import type { Kept } from "src/testing/mock/types/Kept";
import type { Make } from "src/testing/types/Make";

/** How often `make` may give an id that somebody has already. */
const TRIES = 20;

const toName = (kind: string, id: unknown) => JSON.stringify([kind, id]);

/** Where the things are. What was made is there, what was changed is changed, and what is gone is gone. */
export const createShelf = (make: Make) => {
  let all: Kept[] = [];
  let count = 0;
  const gone = new Set<string>();

  const find = (kind: string, id: unknown) =>
    all.find((one) => one.kind === kind && one.id === id);

  const isGone = (kind: string, id: unknown) => gone.has(toName(kind, id));

  const makeOne = (schema: Schema, kind: string, said: Fields) => {
    const made = make(schema, said);
    const read = readWith(schema, made);

    if (!read.isRead) {
      throw new Error(
        `Accord: \`make\` made a "${kind}" that does not fit its own schema: ${describeFields(read.fields)}.`,
      );
    }

    return toFields(made);
  };

  /** One whose id nobody has had yet. */
  const makeNew = (held: Held, said: Fields) => {
    for (let turn = 0; turn < TRIES; turn += 1) {
      const fields = makeOne(held.whole, held.kind, said);
      const id = fields[held.id];

      if (find(held.kind, id) === undefined && !isGone(held.kind, id)) {
        return fields;
      }
    }

    throw new Error(
      `Accord: \`make\` gives every "${held.kind}" the same id. Each one needs its own.`,
    );
  };

  const keep = ({ kind, id }: Held, fields: Fields, under: Fields) => {
    count += 1;

    const kept: Kept = { kind, id: fields[id], fields, under, at: count };

    gone.delete(toName(kind, kept.id));
    all = [...all, kept];

    return kept;
  };

  return {
    find,
    isGone,
    keep,
    makeOne,
    makeNew,
    filter: (isWanted: (one: Kept) => boolean) => all.filter(isWanted),
    /** The thing as one operation shows it. What it lacks for that is made up now, and stays. */
    show: (held: Held, kept: Kept) => {
      if (!readWith(held.schema, kept.fields).isRead) {
        const made = makeOne(held.schema, held.kind, {
          [held.id]: kept.id,
        });

        kept.fields = {
          ...kept.fields,
          ...mergeFields([held.schema], made, kept.fields),
        };
      }

      return kept.fields;
    },
    drop: (kept: Kept) => {
      all = all.filter((one) => one !== kept);
      gone.add(toName(kept.kind, kept.id));
    },
    reset: () => {
      all = [];
      gone.clear();
    },
  };
};
