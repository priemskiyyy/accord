import type { Change } from "src/contract/types/Change";
import type { Every } from "src/contract/types/Every";
import type { GuardOf } from "src/contract/types/GuardOf";
import type { Flat } from "src/contract/types/internal/Flat";
import type { NameOf } from "src/contract/types/NameOf";
import type { GivesOf } from "src/server/types/GivesOf";
import type { Both } from "src/server/types/internal/Both";
import type { Nothing } from "src/server/types/internal/Nothing";

/** A write that is saved. Tell the other devices exactly `path` and `isGone`. They know the rest. */
export type Saved<T> = Change & {
  /** What the guards of this operation gave, so that you know whose devices to tell. */
  given: Flat<Partial<Both<GivesOf<NameOf<GuardOf<Every<T>>>> | Nothing>>>;
};
