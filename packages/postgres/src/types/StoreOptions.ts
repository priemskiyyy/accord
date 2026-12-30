import type { Duration } from "@priemskiyyy/accord/guards";

/** What every store over PostgreSQL can be told. */
export type StoreOptions = {
  /** How long the same request, sent at the same moment, waits for the first one before it hears `underWay`. Without it, 5 seconds. */
  patience?: Duration;
  /**
   * How many may do their work inside of `once` at the same moment. The others wait in a row.
   *
   * Each of them holds a connection while the work runs, and `limit` needs one beside it. So it is one less than your pool has, and that is what it is when you say nothing.
   */
  atOnce?: number;
};
