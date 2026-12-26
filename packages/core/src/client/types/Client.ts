import type { Checked } from "src/client/types/Checked";
import type { Ref } from "src/client/types/Ref";
import type { RefusalOf } from "src/client/types/RefusalOf";
import type { Said } from "src/client/types/Said";
import type { AskOf } from "src/contract/types/AskOf";
import type { Change } from "src/contract/types/Change";
import type { Operation } from "src/contract/types/Operation";

/** Asks the server. It never throws: whatever happens has a `status`. */
export type Client = {
  /** Sends an input and hears one of the answers of the operation. Only what is safe is sent again. */
  ask: <O extends Operation>(
    ref: Ref<O>,
    input: AskOf<O>,
    options?: { signal?: AbortSignal | undefined },
  ) => Promise<Said<O>>;
  /** Looks at an input as the server will, and sends nothing. */
  check: <O extends Operation>(ref: Ref<O>, input: unknown) => Checked<O>;
  /** The guard that would refuse now, as far as the app knows. */
  refusal: <O extends Operation>(ref: Ref<O>) => RefusalOf<O> | undefined;
  /** Another device has changed something: what `changed` on the server has said. */
  heard: (change: Change) => void;
  /** Who uses the app now. */
  who: () => string | null;
  /** Calls `tell` when it is somebody else, until the function that it gives back is called. The hooks listen to it. */
  watchWho: (tell: () => void) => () => void;
};
