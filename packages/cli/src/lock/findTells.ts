import type { Shape } from "@priemskiyyy/accord/tools";
import { peel } from "src/lock/peel";

/** The fields that say that these are two kinds of things, such as `type` in `{ type: "circle" }` and `{ type: "square" }`. */
export const findTells = (from: Shape, to: Shape) => {
  const [one, other] = [peel(from).plain, peel(to).plain];

  if (one.kind !== "object" || other.kind !== "object") {
    return [];
  }

  return Object.entries(one.fields).flatMap(([name, { shape }]) => {
    const theirs = other.fields[name]?.shape;

    if (shape.kind !== "value" || theirs?.kind !== "value") {
      return [];
    }

    if (shape.value === theirs.value) {
      return [];
    }

    return [name];
  });
};
