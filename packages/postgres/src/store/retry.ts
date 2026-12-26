import { readCodes } from "src/store/readCodes";

/** Two have changed the same row. Under `read committed` nobody hears of it, and an app may have set something stricter. */
const CROSSED = "40001";

/** Each time, one of those who have met is through. So this many can meet at the same moment. */
const TRIES = 100;

/** Asks a question again that has met another one. It must be a transaction of its own. */
export const retry = async <Value>(ask: () => Promise<Value>) => {
  for (let turn = 1; turn < TRIES; turn += 1) {
    try {
      return await ask();
    } catch (error) {
      if (!readCodes(error).includes(CROSSED)) {
        throw error;
      }
    }
  }

  return ask();
};
