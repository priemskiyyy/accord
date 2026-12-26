import type { Report } from "src/server/types/Report";
import type { Make } from "src/testing/types/Make";

/** What `createMockApi()` is told beside the contract. */
export type MockApiOptions = {
  /** Makes the values. Take it from a scene of Faux, a new one for each test. */
  make: Make;
  /** How many of a kind there are before anybody has made one. Without it, three. A long list has two parts of that many. */
  many?: number;
  /** Gets the reason of every answer that is `broken` without being told so. Without it, it goes to the console. */
  report?: Report;
};
