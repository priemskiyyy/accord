import type { Shape } from "@priemskiyyy/accord/tools";
import type { Sides } from "src/lock/types/Sides";

/** What an app knows of one operation. */
export type Locked = {
  kind: "query" | "request";
  input: Sides;
  output: Sides;
  /** Each failure with its data, those of the guards as well. */
  fails: { [code: string]: Sides | null };
  /** What the client has to send for each guard. */
  sends: { [guard: string]: Shape };
  /** Whether the client sends it again by itself when an answer is lost. */
  isSafeTwice: boolean;
};
