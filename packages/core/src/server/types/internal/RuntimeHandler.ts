import type { RuntimeGives } from "src/server/types/internal/RuntimeGives";

/** The work of one operation as the code sees it. */
export type RuntimeHandler<Place> = (
  input: unknown,
  given: RuntimeGives,
  place: Place,
) => Promise<unknown>;
