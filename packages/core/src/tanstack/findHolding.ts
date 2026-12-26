import { isSameKind } from "src/tanstack/isSameKind";
import { readHolding } from "src/tanstack/readHolding";
import type { CachedQuery } from "src/tanstack/types/CachedQuery";
import type { Write } from "src/tanstack/types/internal/Write";

/** The queries that hold the same kind of thing as a write, of the person who has written. */
export const findHolding = (
  queries: CachedQuery[],
  write: Pick<Write, "who" | "holds">,
) =>
  queries.flatMap((query) => {
    const holding = readHolding(query);

    if (holding === null || !isSameKind(holding.told, write)) {
      return [];
    }

    return [holding];
  });
