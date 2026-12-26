export type User = { id: string; plan: "free" | "pro" };

export type FolderRow = {
  id: string;
  name: string;
  revision: number;
  owner: string;
  /** Must never leave the server. */
  secret: string;
};

export type QuoteRow = {
  id: string;
  folder: string;
  text: string;
  mood: "calm" | "brave";
};

declare module "src/server" {
  interface Gives {
    signedIn: { user: User };
    mine: { folder: FolderRow };
    once: { tx: unknown };
  }
}
