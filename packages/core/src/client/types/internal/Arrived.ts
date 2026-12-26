/**
 * What a try has brought.
 *
 * - `silence`: nothing came, or not all of it, or not in time.
 * - `answer`: somebody answered. Without a `body` it was no answer of Accord, so somebody else has said it on the way.
 */
export type Arrived =
  | { kind: "silence" }
  | {
      kind: "answer";
      http: number;
      body: { status: string; [more: string]: unknown } | null;
    };
