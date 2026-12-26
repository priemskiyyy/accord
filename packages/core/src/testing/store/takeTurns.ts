import type { Store } from "src/server/types/Store";

/** Every second one reaches the other server, when there is one. */
export const takeTurns =
  <Tx>(store: Store<Tx>, other: Store<Tx> | null) =>
  (at: number) => {
    if (other === null || at % 2 === 0) {
      return store;
    }

    return other;
  };
