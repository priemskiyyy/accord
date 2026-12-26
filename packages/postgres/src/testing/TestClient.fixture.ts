import type { Store } from "@priemskiyyy/accord/server";
import type { StoreOptions } from "src/types/StoreOptions";

/** A client of one driver, as a test of the store uses it. */
export type TestClient<Tx> = {
  open: (options?: StoreOptions) => Store<Tx>;
  /** Asks beside every transaction. */
  ask: (text: string) => Promise<object[]>;
  /** Asks inside of one. */
  askIn: (tx: Tx, text: string) => PromiseLike<unknown>;
  /** Begins to write a question that saves this text, and gives back how to end it and ask it. */
  begin: (tx: Tx, text: string) => () => PromiseLike<unknown>;
  close: () => Promise<unknown>;
};
