import type { TransactionSql } from "postgres";

export type FolderRow = { id: string; name: string; revision: number };

declare module "@priemskiyyy/accord/server" {
  interface Gives {
    signedIn: { user: { id: string } };
    mine: { folder: FolderRow };
    once: { tx: TransactionSql };
  }
}
