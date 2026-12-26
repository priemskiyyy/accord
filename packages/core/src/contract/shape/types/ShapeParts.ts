import type { Bound } from "src/contract/shape/types/Bound";
import type { Shape } from "src/contract/shape/types/Shape";

/** What there is to say about each kind of shape. */
export type ShapeParts = {
  anything: Record<never, never>;
  /** Something that nobody here can compare. Only the same text is the same thing. */
  unclear: { text: string };
  /** A shape that is not all there is to say. JSON Schema has no word for the rest, so it stands here as a text. */
  checked: { shape: Shape; checks: string[] };
  value: { value: string | number | boolean | null };
  text: { least: number; most: number | null; rules: string[] };
  number: {
    least: Bound | null;
    most: Bound | null;
    /** Every number is so many of these: 1 for whole numbers. */
    step: number | null;
  };
  boolean: Record<never, never>;
  list: { item: Shape; least: number; most: number | null };
  tuple: { items: Shape[] };
  object: {
    fields: { [name: string]: { shape: Shape; isNeeded: boolean } };
    /** What becomes of a field that nobody knows. */
    others: "dropped" | "refused" | Shape;
  };
  either: { shapes: Shape[] };
};
