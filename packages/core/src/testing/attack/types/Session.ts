import type { Side } from "src/testing/attack/types/Side";

/** A world in which nothing has happened yet. */
export type Session = {
  ada: Side;
  bob: Side;
  /** Whom a guard has to refuse, by the name of the guard. */
  refused: { [guard: string]: Side };
  /** Somebody who is not signed in. */
  stranger: Pick<Side, "send">;
};
