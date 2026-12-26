import { toParts } from "src/contract/utils/toParts";

/** Nobody sends an input that is nested deeper, except to see what breaks. */
const DEEPEST = 64;

/** A zero ends a text in PostgreSQL, and half a character cannot be written there at all. */
const findInText = (text: string) => {
  if (text.includes("\u0000") || /\p{Surrogate}/u.test(text)) {
    return "not_allowed";
  }

  return null;
};

/** What no work should ever have to think of: a text that a database refuses, a field named `__proto__`, or something without a bottom. */
export const findTrap = (
  value: unknown,
  depth = 0,
): "not_allowed" | "too_deep" | null => {
  if (typeof value === "string") {
    return findInText(value);
  }

  if (typeof value !== "object" || value === null) {
    return null;
  }

  if (depth === DEEPEST) {
    return "too_deep";
  }

  for (const [name, one] of toParts(value)) {
    if (name === "__proto__") {
      return "not_allowed";
    }

    const trap = findInText(name) ?? findTrap(one, depth + 1);

    if (trap !== null) {
      return trap;
    }
  }

  return null;
};
