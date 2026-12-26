import { findFields } from "src/contract/zod/findFields";
import { hasAll } from "src/testing/mock/hasAll";
import { pickSaid } from "src/testing/mock/pickSaid";
import type { Question } from "src/testing/mock/types/Question";
import type { Shelf } from "src/testing/mock/types/Shelf";

/** A field of the input that the things have as well is a filter: `isDone: true`. Nobody knows what the others mean, such as a search. */
const findFilter = ({ held, input, under }: Question) =>
  pickSaid(
    input,
    findFields(held.whole).flatMap(({ name }) => {
      if (name in under) {
        return [];
      }

      return [name];
    }),
  );

/** Answers with a list, or with a part of a long one. The first one to ask finds a few that were always there. */
export const answerMany = (
  shelf: Shelf,
  question: Question,
  { many, begin }: { many: number; begin: (place: string) => boolean },
) => {
  const { held, operation, input, under, belongs } = question;
  const wanted = { ...findFilter(question), ...belongs };

  const findAll = () =>
    shelf.filter(
      (one) =>
        one.kind === held.kind &&
        hasAll(one.under, under) &&
        hasAll(one.fields, wanted),
    );

  if (begin(JSON.stringify([held.kind, under, wanted]))) {
    const least = operation.isPaged ? many * 2 - 1 : many;

    for (let there = findAll().length; there < least; there += 1) {
      const fields = shelf.makeNew(held, wanted);

      shelf.keep(held, fields, under);
    }
  }

  const found = findAll();

  if (!operation.isPaged) {
    return found.map((one) => shelf.show(held, one));
  }

  const { cursor } = input;
  const from = typeof cursor === "string" ? Number.parseInt(cursor, 10) : 0;
  const rest = found.filter(({ at }) => at > from);
  const items = rest.slice(0, many);
  const last = items.at(-1);

  return {
    items: items.map((one) => shelf.show(held, one)),
    next:
      last === undefined || rest.length === items.length ? null : `${last.at}`,
  };
};
