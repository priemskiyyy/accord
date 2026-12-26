import type { StoreHarness } from "src/testing/types/StoreHarness";

/** One thing that has to be true of every store. */
export type StoreLaw = {
  says: string;
  /** Whether the store has to take back what the work wrote. */
  rollsBack?: boolean;
  check: <Tx>(harness: StoreHarness<Tx>) => Promise<void>;
};
