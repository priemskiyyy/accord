import type { Operation } from "src/contract/types/Operation";
import { readWith } from "src/contract/zod/readWith";
import { findLeaves } from "src/testing/attack/findLeaves";
import { replaceAt } from "src/testing/attack/replaceAt";
import type { Chance } from "src/testing/types/internal/Chance";

const change = (value: unknown, by: number) => {
  if (typeof value === "string") {
    return `${value} ${by}`;
  }

  if (typeof value === "number") {
    return by;
  }

  if (typeof value === "boolean") {
    return !value;
  }

  return value;
};

/** An input that says something else in one place, so that two writes can be told apart. The fields that name a thing stay. */
export const vary = (
  { input }: Operation,
  given: unknown,
  { chance, names }: { chance: Chance; names: string[] },
) => {
  const leaves = findLeaves(given).filter(
    ({ way: [field = ""] }) => field !== "" && !names.includes(field),
  );

  const leaf = leaves[chance.below(leaves.length)];
  const by = chance.below(1_000);

  if (leaf === undefined) {
    return given;
  }

  const other = replaceAt(given, leaf.way, change(leaf.value, by));

  if (readWith(input, other).isRead) {
    return other;
  }

  return given;
};
