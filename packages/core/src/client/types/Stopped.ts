import type { Refused } from "src/client/types/Refused";

/**
 * There is no answer that this app could use.
 *
 * - `offline`: no answer came. A write may have been done all the same.
 * - `broken`: the server has a mistake. `code` is the number under which it was written down.
 * - `unknown`: this app is older than the answer. `code` is the name that it does not know.
 * - `answered`: the app has done something about it already, in `refused`. `code` says which one it was.
 */
export type Stopped =
  | { status: "stopped"; why: "offline"; code: null }
  | { status: "stopped"; why: "broken"; code: string | null }
  | { status: "stopped"; why: "unknown"; code: string | null }
  | Answered;

/** An app that has registered nothing never hears it, and so nobody has to match it. */
type Answered = [Refused] extends [never]
  ? never
  : { status: "stopped"; why: "answered"; code: Refused };
