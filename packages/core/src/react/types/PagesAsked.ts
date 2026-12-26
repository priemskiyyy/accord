import type { Said } from "src/client/types/Said";
import type { Asked } from "src/react/types/Asked";
import type { ItemOf } from "src/react/types/ItemOf";

/** What a hook for a long list gives to a screen: all items that are there, and the way to more. */
export type PagesAsked<O> = Asked<O, ItemOf<O>[]> & {
  /** Asks for the next part. It is not there when there is no more, or while one is on its way. */
  more: (() => Promise<void>) | undefined;
  /** Why the last `more` has brought nothing. The items stay as they are. */
  moreFailed: Exclude<Said<O>, { status: "ok" }> | undefined;
};
