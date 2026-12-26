import type { Operation } from "src/contract/types/Operation";
import { isFields } from "src/contract/utils/isFields";
import { findFields } from "src/contract/zod/findFields";
import type { Held } from "src/testing/learn/Held";
import type { Learned } from "src/testing/learn/Learned";
import { answerMany } from "src/testing/mock/answerMany";
import { answerOne } from "src/testing/mock/answerOne";
import { createShelf } from "src/testing/mock/createShelf";
import { mergeFields } from "src/testing/mock/mergeFields";
import { pickSaid } from "src/testing/mock/pickSaid";
import type { Fields } from "src/testing/mock/types/Fields";
import type { Make } from "src/testing/types/Make";

/** Splits what the input says about whom a thing belongs to: into the fields that the thing has for it, because they have the same schema, and the rest. */
const findOwners = (held: Held, { input }: Operation, owners: Fields) => {
  const schemas = new Map(
    findFields(input).map(({ name, schema }) => [name, schema]),
  );

  const own = findFields(held.whole).filter(({ name }) => name !== held.id);
  const belongs: Fields = {};
  const under: Fields = {};

  for (const [name, value] of Object.entries(owners)) {
    const same = own.find(({ schema }) => schema === schemas.get(name));

    if (same === undefined) {
      under[name] = value;
    } else {
      belongs[same.name] = value;
    }
  }

  return { belongs, under };
};

/** Everything that a mock remembers. It answers as a server does whose work is simple. */
export const createThings = (make: Make, many: number) => {
  const shelf = createShelf(make);
  const begun = new Set<string>();
  /** The answers that hold no thing. */
  const others = new Map<string, unknown>();

  const begin = (place: string) => {
    const isFirst = !begun.has(place);

    begun.add(place);

    return isFirst;
  };

  const answerOther = (path: string, operation: Operation, input: Fields) => {
    const place = JSON.stringify([path, input]);

    if (operation.kind === "query" && others.has(place)) {
      return others.get(place);
    }

    const made = make(operation.output);

    const said = isFields(made)
      ? mergeFields([operation.output], made, input)
      : made;

    others.set(place, said);

    return said;
  };

  return {
    answer: (
      { path, operation, knowledge: { held, own, links } }: Learned,
      input: Fields,
    ) => {
      if (held === null) {
        return answerOther(path, operation, input);
      }

      const owners = pickSaid(
        input,
        links.map(({ field }) => field),
      );

      const question = {
        operation,
        held,
        own,
        input,
        ...findOwners(held, operation, owners),
      };

      if (held.as === "many") {
        return answerMany(shelf, question, { many, begin });
      }

      return answerOne(shelf, question);
    },
    put: (held: Held, fields: Fields) => {
      const kept = shelf.find(held.kind, fields[held.id]);

      if (kept === undefined) {
        shelf.keep(held, fields, {});
      } else {
        kept.fields = { ...kept.fields, ...fields };
      }
    },
    isGone: shelf.isGone,
    reset: () => {
      shelf.reset();
      begun.clear();
      others.clear();
    },
  };
};
