import type { Operation } from "src/contract/types/Operation";
import type { Session } from "src/testing/attack/types/Session";
import type { Force } from "src/testing/types/Force";

/** One thing that has to be true of every operation. */
export type Law = (told: {
  path: string;
  operation: Operation;
  /** Everything that the contract has. */
  operations: { path: string; operation: Operation }[];
  /** The part of it that only reads. */
  queries: { path: string; operation: Operation }[];
  /** The operations whose things belong to everybody. */
  shared: string[];
  open: () => Promise<Session>;
  /** A world in which one guard refuses, or `null` when it cannot be told to. */
  openRefusing: (force: Force) => Promise<Session | null>;
  /** What a query answers, without what is another one each time. */
  hide: (path: string, value: unknown) => unknown;
  /** Something is wrong. */
  say: (text: string) => void;
  /** Something could not be tried. */
  skip: (text: string) => void;
}) => Promise<void>;
