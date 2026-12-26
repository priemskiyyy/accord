import { readTold } from "src/tanstack/readTold";
import type { CachedQuery } from "src/tanstack/types/CachedQuery";
import type { Holding } from "src/tanstack/types/internal/Holding";

/** A query with what it says about its thing. Nothing when it is not of Accord, or holds no thing. */
export const readHolding = (query: CachedQuery): Holding | null => {
  const told = readTold(query);
  const holds = told?.holds ?? null;

  if (told === null || holds === null) {
    return null;
  }

  return { query, told: { ...told, holds } };
};
