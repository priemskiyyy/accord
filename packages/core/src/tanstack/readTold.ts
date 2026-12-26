import { isFields } from "src/contract/utils/isFields";
import type { CachedQuery } from "src/tanstack/types/CachedQuery";
import type { Told } from "src/tanstack/types/internal/Told";

/** Only `createShared` writes it, so its form is all there is to look at. */
const isTold = (value: unknown): value is Told =>
  isFields(value) && value["form"] === 1;

/** What a query has brought along, or `null` when the query is none of ours. */
export const readTold = ({ meta }: CachedQuery) => {
  const told = meta?.["accord"];

  if (!isTold(told)) {
    return null;
  }

  return told;
};
