/** One request, as it comes from outside. Nothing in it has been checked. */
export type Asked = {
  headers: Headers;
  /** The input, cut at the size that was allowed. */
  body: unknown;
  /** What the client added for each guard. */
  sent: { [guard: string]: unknown };
  /** Fires when whoever asked has gone away. */
  signal?: AbortSignal | undefined;
};
