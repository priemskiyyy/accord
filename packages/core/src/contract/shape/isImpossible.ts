import { matchShape } from "src/contract/shape/matchShape";
import type { Shape } from "src/contract/shape/types/Shape";

/** Whether there is no value at all, as with `z.never()`. */
export const isImpossible = (shape: Shape): boolean =>
  matchShape(shape, {
    anything: () => false,
    unclear: () => false,
    value: () => false,
    boolean: () => false,
    text: () => false,
    number: () => false,
    checked: ({ shape: inner }) => isImpossible(inner),
    list: ({ item, least }) => least > 0 && isImpossible(item),
    tuple: ({ items }) => items.some(isImpossible),
    either: ({ shapes }) => shapes.every(isImpossible),
    object: ({ fields }) =>
      Object.values(fields).some(
        ({ shape: field, isNeeded }) => isNeeded && isImpossible(field),
      ),
  });
