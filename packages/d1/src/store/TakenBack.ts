import type { Kept } from "@priemskiyyy/accord/server";

/** Ends a transaction on purpose, before anything is saved. */
export class TakenBack extends Error {
  kept: Kept;

  constructor(kept: Kept) {
    super("The work refused, so nothing of it is saved.");

    this.kept = kept;
  }
}
