import type { ShapeOf } from "src/contract/shape/types/ShapeOf";
import type { ShapeParts } from "src/contract/shape/types/ShapeParts";

/** One answer for every kind of shape. A kind that is added later does not compile until somebody has one for it. */
export const matchShape = <Kind extends keyof ShapeParts, Result>(
  shape: ShapeOf<Kind>,
  cases: { [Each in keyof ShapeParts]: (shape: ShapeOf<Each>) => Result },
) => cases[shape.kind](shape);
