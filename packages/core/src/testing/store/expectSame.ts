import { isSame } from "src/testing/attack/isSame";

/** Says what is wrong, without a word of the runner that somebody uses. */
export const expectSame = (is: unknown, wanted: unknown, what: string) => {
  if (!isSame(is, wanted)) {
    throw new Error(
      `${what}: expected ${JSON.stringify(wanted)}, and it is ${JSON.stringify(is)}`,
    );
  }
};
