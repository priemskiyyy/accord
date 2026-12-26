import type { ShapeParts } from "src/contract/shape/types/ShapeParts";

/** A shape of one kind, or of several. */
export type ShapeOf<Kind extends keyof ShapeParts> = {
  [Each in Kind]: { kind: Each } & ShapeParts[Each];
}[Kind];
