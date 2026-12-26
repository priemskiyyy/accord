import type { Write } from "src/tanstack/types/internal/Write";

type Kept = Pick<Write, "who" | "holds">;

/** Whether two are about the same kind of thing, and of the same person. */
export const isSameKind = (one: Kept, other: Kept) =>
  one.who === other.who && one.holds.thing === other.holds.thing;
