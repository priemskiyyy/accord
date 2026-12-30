import { parseDuration } from "@priemskiyyy/accord/tools";
import type { StressOrder } from "src/command/types/StressOrder";

type Duration = NonNullable<StressOrder["sizes"]["lasts"]>;

const isDuration = (text: string): text is Duration =>
  parseDuration(text) !== null;

/** The time behind an option: `30s`. */
export const readDuration = (name: string, text: string | undefined) => {
  if (text === undefined) {
    return undefined;
  }

  if (!isDuration(text)) {
    throw new Error(`--${name} takes a time, such as 30s, and not "${text}".`);
  }

  return text;
};
