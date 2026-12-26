import type { RuntimeSaid } from "src/client/types/internal/RuntimeSaid";

/** What goes with a request through the guards of a mock: which operation it is, and what it was told to say. */
export type MockPlace = {
  path: string;
  said: RuntimeSaid | null;
};
