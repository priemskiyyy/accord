import type { Duration } from "@priemskiyyy/noon";
import { parseDuration } from "src/guards/parseDuration";

/** `"5s"` in milliseconds. The types refuse most of what is none, and this does the rest. */
export const demandDuration = (time: Duration, what: string) => {
  const long = parseDuration(time);

  if (long === null) {
    throw new Error(
      `Accord: "${time}" is no ${what}. Write it like "30s", at most 24 days.`,
    );
  }

  return long;
};
