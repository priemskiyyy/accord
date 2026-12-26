import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";

/** What every guard is told about the request, beside what the guards before it gave. */
export type GuardInput<Options, Sends, Reads> = {
  /** What this operation asks of the guard: `"pro"` in `plan("pro")`. */
  options: Options;
  headers: Headers;
  /** What the client added for this guard. */
  sent: [Sends] extends [null] ? undefined : OutputOfSchema<Sends>;
  /** The part of the input that the guard reads. */
  input: [Reads] extends [null] ? undefined : OutputOfSchema<Reads>;
  /** The operation: `"folders.rename"`. */
  operation: string;
  /** The whole input, and nobody has checked it. */
  body: unknown;
  /** Fires when whoever asked has gone away. */
  signal: AbortSignal | undefined;
};
