import { toList } from "src/contract/utils/toList";
import { toParts } from "src/contract/utils/toParts";
import { findLeaves } from "src/testing/attack/findLeaves";
import { isMoment } from "src/testing/attack/isMoment";
import { toField } from "src/testing/attack/toField";
import type { View } from "src/testing/attack/types/View";

/** Where each value was seen first. */
const nameValues = (value: unknown, from: string) => {
  const names = new Map<unknown, string>();

  for (const leaf of findLeaves(value)) {
    if (!names.has(leaf.value)) {
      names.set(leaf.value, `${from}:${toField(leaf.way)}`);
    }
  }

  return names;
};

/**
 * What somebody sees, in words that are the same in two worlds. An id is another one in each, so it is named after where it came from. A time is only a time.
 */
export const nameNew = (view: View, before: View, input: unknown) => {
  const names = new Map([
    ...nameValues(before, "before"),
    ...nameValues(input, "input"),
  ]);

  const name = (value: unknown): unknown => {
    // Two moments of one world may be the same, and in the next one they are not. So they get no name after where they stood.
    if (isMoment(value)) {
      return "moment";
    }

    if (typeof value === "string") {
      return names.get(value) ?? "new";
    }

    if (Array.isArray(value)) {
      return toList(value)
        .map((one) => JSON.stringify(name(one)))
        .sort();
    }

    if (typeof value !== "object" || value === null) {
      return value;
    }

    return Object.fromEntries(
      toParts(value).map(([own, one]) => [own, name(one)]),
    );
  };

  return JSON.stringify(name(view));
};
