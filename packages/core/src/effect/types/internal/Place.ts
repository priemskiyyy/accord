import type { Context } from "effect";

/** What a fiber hands to the one that goes on for it on the other side of a promise: everything it has, and the signal that stops both. */
export type Place = {
  context: Context.Context<unknown>;
  signal: AbortSignal;
};
