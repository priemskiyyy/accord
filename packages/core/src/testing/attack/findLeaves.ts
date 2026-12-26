import { toParts } from "src/contract/utils/toParts";

/** Every value that has nothing inside, with the way to it. */
export const findLeaves = (
  value: unknown,
  way: string[] = [],
): { way: string[]; value: unknown }[] => {
  if (typeof value !== "object" || value === null) {
    return [{ way, value }];
  }

  return toParts(value).flatMap(([name, one]) =>
    findLeaves(one, [...way, name]),
  );
};
