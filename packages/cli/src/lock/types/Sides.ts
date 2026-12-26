import type { Shape } from "@priemskiyyy/accord/tools";

/** Something that travels. The one who sends it has filled in the defaults, and the one who reads it does so again. */
export type Sides = {
  read: Shape;
  /** `null` when it is the same. */
  sent: Shape | null;
};
