import { toParts } from "src/contract/utils/toParts";

/** The same value with something else in one place. `undefined` takes the field out, and a field that was not there is added. */
export const replaceAt = (
  value: unknown,
  [name, ...rest]: string[],
  by: unknown,
): unknown => {
  if (name === undefined) {
    return by;
  }

  if (Array.isArray(value)) {
    return value.map((one: unknown, at) => {
      if (`${at}` !== name) {
        return one;
      }

      return replaceAt(one, rest, by);
    });
  }

  if (typeof value !== "object" || value === null) {
    return value;
  }

  if (!Object.hasOwn(value, name)) {
    return { ...value, [name]: replaceAt(undefined, rest, by) };
  }

  return Object.fromEntries(
    toParts(value).map(([own, one]) => {
      if (own !== name) {
        return [own, one];
      }

      return [own, replaceAt(one, rest, by)];
    }),
  );
};
