import type { Force } from "src/testing/types/Force";
import type { World } from "src/testing/types/World";

/** What makes a world, as the code sees it. */
export type RuntimeCreate = (
  force: Force | null,
) => Promise<World<unknown> | null> | World<unknown> | null;
