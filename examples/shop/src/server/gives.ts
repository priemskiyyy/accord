/** What each guard hands on to the work. An app never sees this file. */
export type User = { id: string };

export type FolderRow = {
  id: string;
  name: string;
  revision: number;
  /** Not in the contract, so it never leaves the server. */
  owner: string;
};

export type QuoteRow = {
  id: string;
  folder: string;
  text: string;
  mood: "calm" | "brave";
};

declare module "@priemskiyyy/accord/server" {
  // It has to be an interface. A rule of ESLint that turns interfaces into types breaks it.
  interface Gives {
    signedIn: { user: User };
    mine: { folder: FolderRow };
    once: { tx: null };
  }
}
