import { grow } from "src/testing/mock/grow";
import { hasAll } from "src/testing/mock/hasAll";
import { mergeFields } from "src/testing/mock/mergeFields";
import type { Kept } from "src/testing/mock/types/Kept";
import type { Question } from "src/testing/mock/types/Question";
import type { Shelf } from "src/testing/mock/types/Shelf";

/** The input without what only says which thing it is, and whom it belongs to. */
const findSaid = ({ input, own, under, held }: Question) =>
  Object.fromEntries(
    Object.entries(input).filter(
      ([field]) => field !== own && field !== held.id && !(field in under),
    ),
  );

/** Changes a thing as the input says, and as `soon` promises. */
const change = (shelf: Shelf, kept: Kept, question: Question) => {
  const { held, operation, input } = question;
  const before = shelf.show(held, kept);

  const after = mergeFields([held.schema, held.whole], before, {
    ...findSaid(question),
    ...operation.soon?.(input),
    [held.id]: kept.id,
  });

  if (held.version === null) {
    return after;
  }

  return mergeFields([held.schema, held.whole], after, {
    [held.version]: grow(before[held.version]),
  });
};

/** An input that names no thing: whose it is comes from somewhere else, or it makes a new one. */
const answerNameless = (shelf: Shelf, question: Question) => {
  const { held, operation, under, belongs } = question;

  if (operation.kind === "query") {
    const [first] = shelf.filter(
      (one) =>
        one.kind === held.kind &&
        hasAll(one.under, under) &&
        hasAll(one.fields, belongs),
    );

    return shelf.show(
      held,
      first ?? shelf.keep(held, shelf.makeNew(held, belongs), under),
    );
  }

  const made = shelf.makeNew(held, belongs);

  return shelf.keep(
    held,
    mergeFields([held.schema, held.whole], made, findSaid(question)),
    under,
  ).fields;
};

/** Answers with one thing. A write changes it, makes it, or takes it away. */
export const answerOne = (shelf: Shelf, question: Question) => {
  const { held, operation, own, input, under, belongs } = question;

  if (own === null) {
    return answerNameless(shelf, question);
  }

  const id = input[own];

  const kept =
    shelf.find(held.kind, id) ??
    shelf.keep(
      held,
      shelf.makeOne(held.whole, held.kind, { ...belongs, [held.id]: id }),
      under,
    );

  if (operation.kind === "query") {
    return shelf.show(held, kept);
  }

  if (held.as === "gone") {
    shelf.drop(kept);

    return mergeFields(
      [held.schema],
      shelf.makeOne(held.schema, held.kind, { [held.id]: id }),
      kept.fields,
    );
  }

  kept.fields = change(shelf, kept, question);

  return kept.fields;
};
