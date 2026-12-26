import { isSame } from "src/testing/attack/isSame";
import type { View } from "src/testing/attack/types/View";

/** The first query that says something else than before, or `undefined`. What belongs to everybody may be changed by everybody. */
export const findChange = (before: View, after: View, shared: string[]) =>
  Object.keys(before).find(
    (path) => !shared.includes(path) && !isSame(before[path], after[path]),
  );
