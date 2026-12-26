import { createExample } from "src/contract/shape/createExample";
import type { Shape } from "src/contract/shape/types/Shape";
import type { Operation } from "src/contract/types/Operation";
import { isFields } from "src/contract/utils/isFields";
import { readWith } from "src/contract/zod/readWith";
import { toShape } from "src/contract/zod/toShape";
import { createUnknownId } from "src/testing/attack/createUnknownId";
import { findLeaves } from "src/testing/attack/findLeaves";
import { isSame } from "src/testing/attack/isSame";
import { readByGuards } from "src/testing/attack/readByGuards";
import { replaceAt } from "src/testing/attack/replaceAt";

type Place = { way: string[]; values: unknown[] };

/** What fits in many places. */
const PLAIN = ["other", "x", 1, 2, true, false, null, []];

/** What is nearly the same: the next number, or an id that nobody has. */
const listNear = (value: unknown) => {
  if (typeof value === "number") {
    return [value + 1, value - 1];
  }

  if (typeof value !== "string") {
    return [];
  }

  return [createUnknownId(value, () => true)];
};

/** One of each thing that may stand here. */
const listKinds = (shape: Shape): unknown[] => {
  if (shape.kind === "checked") {
    return listKinds(shape.shape);
  }

  if (shape.kind === "either") {
    return shape.shapes.flatMap(listKinds);
  }

  return [createExample(shape)];
};

/** Every place of an input, also those that this one leaves empty. */
const listPlaces = (shape: Shape, value: unknown, way: string[]): Place[] => {
  if (shape.kind === "checked") {
    return listPlaces(shape.shape, value, way);
  }

  if (shape.kind === "object" && isFields(value)) {
    return Object.entries(shape.fields).flatMap(([name, field]) =>
      listPlaces(field.shape, value[name], [...way, name]),
    );
  }

  if (typeof value === "object" && value !== null) {
    return findLeaves(value, way).map((leaf) => ({
      way: leaf.way,
      values: [...listNear(leaf.value), ...PLAIN],
    }));
  }

  if (shape.kind === "value") {
    // There is nothing beside it.
    return [];
  }

  return [{ way, values: [...listNear(value), ...listKinds(shape), ...PLAIN] }];
};

/**
 * Another good input that the guards before `once` see no difference in. The ones after it are not asked any more when the key is known.
 *
 * `isPossible` is false when there is no place for a difference, so nobody could send one.
 */
export const createOther = (operation: Operation, good: unknown) => {
  const last = operation.needs.findIndex(({ name }) => name === "once");
  const guarded = readByGuards(operation.needs.slice(0, last), good);
  const shape = toShape(operation.input, "The input");

  const places = listPlaces(shape, good, []).filter(
    ({ way }) => way.length > 0 && !guarded.includes(way.join(".")),
  );

  const other = places
    .flatMap(({ way, values }) =>
      values.map((value) => replaceAt(good, way, value)),
    )
    .find((one) => {
      const read = readWith(operation.input, one);

      return read.isRead && !isSame(read.value, good);
    });

  return { other, isPossible: places.length > 0 };
};
