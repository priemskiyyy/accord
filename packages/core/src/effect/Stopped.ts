/** Somebody has stopped the request, and nobody waits for its answer. That is no mistake, so nobody writes it down. */
export class Stopped extends Error {
  constructor() {
    super("The request was stopped.");
  }
}
