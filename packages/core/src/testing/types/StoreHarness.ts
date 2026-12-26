import type { Store } from "src/server/types/Store";

/** A store with a table beside it, in which the work writes. */
export type StoreHarness<Tx> = {
  store: Store<Tx>;
  /** A second one over the same place, as the next server has it. `null` says that there can only be one, as with a memory. */
  other: Store<Tx> | null;
  /** Writes a text with the `tx` that the work gets. */
  write: (tx: Tx, text: string) => Promise<void> | void;
  /** Every text that is saved. */
  written: () => Promise<string[]>;
  close?: () => Promise<void> | void;
};
