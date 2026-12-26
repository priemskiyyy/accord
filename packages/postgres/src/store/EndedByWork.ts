/** The work has ended the transaction itself, with a `commit` or `rollback` that it has written as a text. So what it wrote is saved without its answer, or the other way round. */
export class EndedByWork extends Error {
  constructor() {
    super(
      "Accord: somebody has ended this transaction in the middle of the work, with `commit` or `rollback`. Take that out, because the store does both by itself.",
    );
  }
}
