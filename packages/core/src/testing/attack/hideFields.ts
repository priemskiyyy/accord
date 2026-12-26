import { toList } from "src/contract/utils/toList";
import { toParts } from "src/contract/utils/toParts";

/** The same value, with one word in the place of every field that says something else each time. */
export const hideFields = (
  value: unknown,
  fields: Set<string>,
  way: string[] = [],
): unknown => {
  if (fields.has(way.join("."))) {
    return "another one each time";
  }

  if (Array.isArray(value)) {
    return toList(value).map((one) => hideFields(one, fields, way));
  }

  if (typeof value !== "object" || value === null) {
    return value;
  }

  return Object.fromEntries(
    toParts(value).map(([name, one]) => [
      name,
      hideFields(one, fields, [...way, name]),
    ]),
  );
};
