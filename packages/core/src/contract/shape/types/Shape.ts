import type { ShapeOf } from "src/contract/shape/types/ShapeOf";
import type { ShapeParts } from "src/contract/shape/types/ShapeParts";

/**
 * What a schema allows, in our own words. A schema library writes the same thing in another way with every version, and the lock lies in a repository for years.
 */
export type Shape = ShapeOf<keyof ShapeParts>;
