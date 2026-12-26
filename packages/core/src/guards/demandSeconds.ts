import { parseSeconds } from "src/guards/parseSeconds";

/** `"5s"` in milliseconds. The types refuse most of what is none, and this does the rest. */
export const demandSeconds = (time: string, what: string) => {
  const long = parseSeconds(time);

  if (long === null) {
    throw new Error(
      `Accord: "${time}" is no ${what}. Write whole seconds: "30s".`,
    );
  }

  return long;
};
