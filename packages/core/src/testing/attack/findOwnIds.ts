import type { Operation } from "src/contract/types/Operation";
import { findThings } from "src/contract/utils/findThings";
import { findLeaves } from "src/testing/attack/findLeaves";
import { isIdField } from "src/testing/attack/isIdField";
import { readByGuards } from "src/testing/attack/readByGuards";
import type { View } from "src/testing/attack/types/View";

type Id = string | number;

const isId = (value: unknown): value is Id =>
  (typeof value === "string" && value !== "") || typeof value === "number";

/** `folder_1` and `0198-ab` look like an id, and `Ada` does not. */
const looksLikeId = (value: Id) =>
  typeof value === "string" && !/\s/.test(value) && /[\d_-]/.test(value);

/** A number may be an id, and a count, and a revision. */
const isNumber = (value: Id) => /^\d{1,9}$/.test(`${value}`);

/** The ids in the example of one person that belong to nobody else: a guard asks whose they are, or this person sees them and the examples of the two are different. */
export const findOwnIds = ({
  operation,
  operations,
  mine,
  theirs,
  view,
}: {
  operation: Operation;
  /** Without the ones that belong to everybody: what stands in them is nobody's. */
  operations: { path: string; operation: Operation }[];
  mine: unknown;
  theirs: unknown;
  view: View;
}) => {
  const guarded = readByGuards(operation.needs, mine);

  const seen = new Set(
    operations.flatMap(({ path }) =>
      findLeaves(view[path]).map(({ value }) => value),
    ),
  );

  const held = new Set(
    operations.flatMap((one) =>
      findThings(one.operation, view[one.path]).map(({ id }) => id),
    ),
  );

  const others = new Map(
    findLeaves(theirs).map(({ way, value }) => [way.join("."), value]),
  );

  const isNamed = ([field = "", ...rest]: string[]): boolean => {
    if (rest.length > 0) {
      return isNamed(rest);
    }

    return isIdField(field, operations);
  };

  const ids = findLeaves(mine).flatMap(({ way, value }) => {
    const place = way.join(".");

    if (!isId(value) || (isNumber(value) && !isNamed(way))) {
      return [];
    }

    const isKnown =
      guarded.includes(place) ||
      held.has(value) ||
      (seen.has(value) && looksLikeId(value));

    if (!isKnown) {
      return [];
    }

    return [{ way, id: value, isOwn: others.get(place) !== value }];
  });

  return {
    own: ids.filter(({ isOwn }) => isOwn),
    /** Both examples have the same one, and so nobody can try what belongs to somebody else. */
    isShared: ids.length > 0 && ids.every(({ isOwn }) => !isOwn),
    /** Whether an answer has this id in it. */
    isIn: (answer: unknown, id: Id) =>
      findLeaves(answer).some(
        ({ way, value }) => value === id && (!isNumber(id) || isNamed(way)),
      ),
  };
};
