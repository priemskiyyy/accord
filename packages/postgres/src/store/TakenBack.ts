/** Ends a transaction on purpose. The work is over, and nothing went wrong. */
export class TakenBack extends Error {
  constructor() {
    super("Nothing of this transaction is saved, and that is on purpose.");
  }
}
