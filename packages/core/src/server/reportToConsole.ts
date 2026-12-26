import type { Report } from "src/server/types/Report";

/** For whoever has not said where reasons go. A number that nobody can look up would help nobody. */
export const reportToConsole: Report = (error, { operation }) => {
  const code = crypto.randomUUID();

  console.error(`Accord: ${operation} is broken, ${code}`, error);

  return code;
};
