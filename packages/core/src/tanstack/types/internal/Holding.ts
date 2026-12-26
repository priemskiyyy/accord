import type { Holds } from "src/contract/types/Holds";
import type { CachedQuery } from "src/tanstack/types/CachedQuery";
import type { Told } from "src/tanstack/types/internal/Told";

/** A query that says which thing it holds. */
export type Holding = { query: CachedQuery; told: Told & { holds: Holds } };
