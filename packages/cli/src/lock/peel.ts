import type { Shape, ShapeOf } from "@priemskiyyy/accord/tools";

type Plain = Exclude<Shape, ShapeOf<"checked">>;

/** What can be compared, and beside it the checks that nobody here can read. */
export const peel = (shape: Shape): { plain: Plain; checks: string[] } => {
  if (shape.kind !== "checked") {
    return { plain: shape, checks: [] };
  }

  const { plain, checks } = peel(shape.shape);

  return { plain, checks: [...checks, ...shape.checks] };
};
