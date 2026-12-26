import type { Holds } from "src/contract/types/Holds";

/** Something that a write says about things, by itself or as the server has answered it. */
export type Write = {
  /** Later writes have a higher one. */
  order: number;
  who: string | null;
  holds: Holds;
  value: unknown;
};
