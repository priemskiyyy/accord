import type { createShelf } from "src/testing/mock/createShelf";

/** Where the things of a mock are. */
export type Shelf = ReturnType<typeof createShelf>;
