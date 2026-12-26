import type { PlacedNext } from "src/server/types/internal/PlacedNext";
import type { RuntimeGives } from "src/server/types/internal/RuntimeGives";
import type { RuntimeTold } from "src/server/types/internal/RuntimeTold";

/** The half of a guard as the code sees it. The place is whatever a kind of server hands from one step to the next one: with Effect the services of the fiber, and nothing without it. */
export type RuntimeHalf<Place> = (
  told: RuntimeTold & RuntimeGives,
  next: PlacedNext<Place>,
  place: Place,
) => Promise<unknown>;
