import { readCodes } from "src/store/readCodes";

/** Somebody else holds the key for too long, also for the time that the database gives a statement, has saved it a moment ago where nobody may read it yet, or two have waited for each other. */
const CODES = new Set(["55P03", "57014", "40001", "40P01"]);

/** Whether an error says only that somebody else was faster. */
export const isInTheWay = (error: unknown) =>
  readCodes(error).some((code) => CODES.has(code));
