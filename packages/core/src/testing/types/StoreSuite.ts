import type { StoreHarness } from "src/testing/types/StoreHarness";

export type StoreSuite<Tx> = {
  /** `test` of your runner: Vitest, `bun:test` or `node:test`. */
  test: (name: string, run: () => Promise<void>) => unknown;
  /** Makes an empty one, for each law a new one. */
  create: () => Promise<StoreHarness<Tx>>;
  /** Whether what the work has written is taken back when the work refuses. It is false for the memory alone. */
  canRollBack?: boolean;
};
