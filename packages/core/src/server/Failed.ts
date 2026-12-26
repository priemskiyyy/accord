/** Work that has failed, and did not answer. Effect knows the difference, and a promise does not. */
export class Failed extends Error {
  constructor(reason: unknown) {
    super("The work failed.", { cause: reason });
  }
}
