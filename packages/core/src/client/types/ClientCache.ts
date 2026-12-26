import type { Ending } from "src/client/types/Ending";
import type { Ref } from "src/client/types/Ref";
import type { Change } from "src/contract/types/Change";

/** What the client tells the cache of an app. `tanstack()` makes one for TanStack Query. */
export type ClientCache = {
  /** A write leaves now. What it gives back is called once, when it has ended. */
  begin: (write: {
    ref: Ref;
    /** Who has begun it. By the time it ends, somebody else may be signed in. */
    who: string | null;
    input: unknown;
  }) => (ending: Ending) => void;
  /** Another device has changed something. */
  heard: (change: Change) => void;
};
