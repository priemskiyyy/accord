import type { D1Tx } from "src/types/D1Tx";

export type Reader = { id: string };

declare module "@priemskiyyy/accord/server" {
  interface Gives {
    signedIn: { user: Reader };
    once: { tx: D1Tx };
  }
}
