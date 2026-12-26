import type { Operation } from "src/contract/types/Operation";
import type { Knowledge } from "src/testing/learn/Knowledge";

/** An operation, with what the contract says about its answer. */
export type Learned = {
  path: string;
  operation: Operation;
  knowledge: Knowledge;
};
