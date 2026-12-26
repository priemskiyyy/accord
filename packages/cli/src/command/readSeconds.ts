import { parseSeconds } from "@priemskiyyy/accord/tools";
import type { StressOrder } from "src/command/types/StressOrder";

type Seconds = NonNullable<StressOrder["sizes"]["lasts"]>;

const isSeconds = (text: string): text is Seconds =>
  parseSeconds(text) !== null;

/** The time behind an option: `30s`. */
export const readSeconds = (name: string, text: string | undefined) => {
  if (text === undefined) {
    return undefined;
  }

  if (!isSeconds(text)) {
    throw new Error(
      `--${name} takes whole seconds, such as 30s, and not "${text}".`,
    );
  }

  return text;
};
