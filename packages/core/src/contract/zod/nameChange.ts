import { CHANGES } from "src/contract/shape/CHANGES";
import { toText } from "src/contract/zod/toText";

/** `trim` and its like by their name, and any other change by its text. */
export const nameChange = (change: string) => {
  const text = toText(change);
  const [, name = ""] = /=> \w+\.(\w+)\(\)$/.exec(text) ?? [];

  if (Object.hasOwn(CHANGES, name)) {
    return name;
  }

  return `changed by ${text}`;
};
