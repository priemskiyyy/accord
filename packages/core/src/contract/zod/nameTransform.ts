import { toText } from "src/contract/zod/toText";

/** Zod gives a second thing to a change that asks for it, and only with that it can refuse. */
export const nameTransform = (change: {
  length: number;
  toString: () => string;
}) => {
  if (change.length < 2) {
    return [];
  }

  return [`refused by ${toText(change.toString())}`];
};
