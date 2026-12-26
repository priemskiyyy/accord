import type { Guard } from "src/contract/types/Guard";
import type { Operation } from "src/contract/types/Operation";
import type { RuntimeHalf } from "src/server/types/internal/RuntimeHalf";
import type { RuntimeHandler } from "src/server/types/internal/RuntimeHandler";

/** An operation with everything that the server wrote for it. */
export type Prepared<Place> = {
  path: string;
  operation: Operation;
  /** Without `anyone`, which has nothing to decide. */
  steps: { guard: Guard; half: RuntimeHalf<Place> }[];
  handler: RuntimeHandler<Place>;
};
