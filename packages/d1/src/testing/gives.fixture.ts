import type { D1Tx } from "@priemskiyyy/d1";

export type Reader = { id: string };

declare module "@priemskiyyy/accord/server" {
  interface Gives {
    signedIn: { user: Reader };
    once: { tx: D1Tx };
  }
}
