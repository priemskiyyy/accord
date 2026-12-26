import type { Answer } from "src/contract/types/Answer";
import type { View } from "src/testing/attack/types/View";

/** One person in a world. */
export type Side = {
  /** An example for every operation, as this person would send it. */
  inputs: Map<string, unknown>;
  send: (path: string, input: unknown, key?: string) => Promise<Answer>;
  /** Asks every query. */
  see: () => Promise<View>;
};
