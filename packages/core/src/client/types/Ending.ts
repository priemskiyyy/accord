/** How a write ended, as far as the client knows. */
export type Ending =
  | { kind: "saved"; value: unknown }
  /** The server said no, so nothing has changed. */
  | { kind: "refused" }
  /** Nobody knows whether it was done. */
  | { kind: "lost" };
