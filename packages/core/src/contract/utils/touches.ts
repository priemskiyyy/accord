import type { Change } from "src/contract/types/Change";
import { findHome } from "src/contract/utils/findHome";

const isIn = (inner: string, outer: string) =>
  inner === outer || inner.startsWith(`${outer}.`);

/** Whether a query may be different after a write: when it lies in the same folder or in one above it, when it says `from`, and when it lies below something that is gone. */
export const touches = (
  { path, isGone }: Change,
  query: { path: string; from: string[] },
) => {
  const written = findHome(path);
  const read = findHome(query.path);

  if (isGone && isIn(read, written)) {
    return true;
  }

  return [read, ...query.from].some((folder) => isIn(written, folder));
};
