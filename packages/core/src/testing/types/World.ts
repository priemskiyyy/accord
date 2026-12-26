import type { Serve } from "src/server/types/Serve";

/** A server with nothing in it but what two people have. */
export type World<Person> = {
  serve: Serve;
  ada: Person;
  bob: Person;
  /** What somebody sends who is signed in, and what a stranger sends, who is `null`. */
  headersOf: (person: Person | null) => Headers;
  /**
   * Somebody whom a guard has to refuse, for each guard that looks at the person: `{ admin: member }`. When it depends on what an operation asks, say that as well: `{ 'role("admin")': editor }`.
   */
  refused?: { [guard: string]: Person };
  /** Clears up, when there is something to clear up. */
  close?: () => Promise<void> | void;
};
