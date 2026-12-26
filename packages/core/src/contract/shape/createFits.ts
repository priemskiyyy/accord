import { matchShape } from "src/contract/shape/matchShape";
import type { Bound } from "src/contract/shape/types/Bound";
import type { Shape } from "src/contract/shape/types/Shape";
import type { ShapeOf } from "src/contract/shape/types/ShapeOf";
import type { Strictness } from "src/contract/shape/types/Strictness";
import { isFields } from "src/contract/utils/isFields";
import { toList } from "src/contract/utils/toList";

const isAbove = (value: number, bound: Bound | null) => {
  if (bound === null || value > bound.at) {
    return true;
  }

  return bound.isIn && value === bound.at;
};

const isBelow = (value: number, bound: Bound | null) => {
  if (bound === null || value < bound.at) {
    return true;
  }

  return bound.isIn && value === bound.at;
};

const isLong = (length: number, least: number, most: number | null) =>
  length >= least && length <= (most ?? length);

/** Holds values against shapes, as strict as somebody wants it. */
export const createFits = ({
  obeys,
  isStep,
  holds,
  isUnclearFine,
}: Strictness) => {
  const isOnStep = (value: number, step: number | null) =>
    step === null || isStep(value, step);

  const fits = (value: unknown, shape: Shape): boolean =>
    matchShape(shape, {
      anything: () => true,
      unclear: () => isUnclearFine,
      checked: ({ shape: inner, checks }) =>
        holds(checks, value, fits(value, inner)),
      value: (one) => value === one.value,
      boolean: () => typeof value === "boolean",
      text: ({ least, most, rules }) =>
        typeof value === "string" &&
        isLong(value.length, least, most) &&
        rules.every((rule) => obeys(value, rule)),
      number: ({ least, most, step }) =>
        typeof value === "number" &&
        isAbove(value, least) &&
        isBelow(value, most) &&
        isOnStep(value, step),
      list: ({ item, least, most }) =>
        Array.isArray(value) &&
        isLong(value.length, least, most) &&
        toList(value).every((one) => fits(one, item)),
      tuple: ({ items }) =>
        Array.isArray(value) &&
        value.length === items.length &&
        items.every((item, at) => fits(value[at], item)),
      either: ({ shapes }) => shapes.some((one) => fits(value, one)),
      object: (one) => isFields(value) && fitsFields(value, one),
    });

  const fitsFields = (
    value: { [name: string]: unknown },
    { fields, others }: ShapeOf<"object">,
  ) =>
    Object.entries(fields).every(([name, { shape, isNeeded }]) => {
      if (!Object.hasOwn(value, name)) {
        return !isNeeded;
      }

      return fits(value[name], shape);
    }) &&
    Object.entries(value).every(([name, one]) => {
      if (Object.hasOwn(fields, name) || others === "dropped") {
        return true;
      }

      return others !== "refused" && fits(one, others);
    });

  return fits;
};
