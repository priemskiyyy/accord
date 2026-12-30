import { is, ms } from "@priemskiyyy/noon";

/** A timer counts in 32 bits. With one more it fires at once, so a long wait would become none. */
const LONGEST = 2 ** 31 - 1;

/** `"5s"` in milliseconds, or `null` when it is nothing that a timer can wait for. */
export const parseDuration = (time: unknown) => {
  if (!is.duration(time)) {
    return null;
  }

  const long = ms(time);

  if (long === 0 || long > LONGEST) {
    return null;
  }

  return long;
};
