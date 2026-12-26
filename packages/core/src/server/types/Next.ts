import type { Answered } from "src/server/types/Answered";

/** Goes on to the next guard, or to the work. It takes what this guard gives, and is called once. */
export type Next<Gives> = ((gives: Gives) => Promise<Answered>) & {
  /** Goes on once more, after nothing of what was done before was saved: a transaction that was taken back, because somebody else was quicker. */
  anew: (gives: Gives) => Promise<Answered>;
  /** Gives an answer that was kept before. It is held against the contract again, because the server may be a newer one by now. */
  replay: (kept: unknown) => Answered;
};
