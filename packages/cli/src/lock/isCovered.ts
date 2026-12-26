import { mayFit } from "@priemskiyyy/accord/tools";
import type { ShapeOf } from "@priemskiyyy/accord/tools";

type Bound = NonNullable<ShapeOf<"number">["least"]>;

type Lengths = { least: number; most: number | null };

const isNotAbove = (one: number | null, other: number | null) => {
  if (other === null) {
    return true;
  }

  return one !== null && one <= other;
};

const isLongCovered = (from: Lengths, to: Lengths) =>
  from.least >= to.least && isNotAbove(from.most, to.most);

const isInside = (own: Bound, outer: Bound, distance: number) => {
  if (distance !== 0) {
    return distance > 0;
  }

  return outer.isIn || !own.isIn;
};

/** Among whole numbers, more than 2 is from 3 on. */
const toWhole = (
  bound: Bound | null,
  { step }: ShapeOf<"number">,
  away: 1 | -1,
): Bound | null => {
  if (bound === null || step !== 1) {
    return bound;
  }

  const whole = away * Math.ceil(away * bound.at);

  if (whole === bound.at && !bound.isIn) {
    return { at: whole + away, isIn: true };
  }

  return { at: whole, isIn: true };
};

const isLeastCovered = (from: ShapeOf<"number">, to: ShapeOf<"number">) => {
  const own = toWhole(from.least, from, 1);

  if (to.least === null) {
    return true;
  }

  return own !== null && isInside(own, to.least, own.at - to.least.at);
};

const isMostCovered = (from: ShapeOf<"number">, to: ShapeOf<"number">) => {
  const own = toWhole(from.most, from, -1);

  if (to.most === null) {
    return true;
  }

  return own !== null && isInside(own, to.most, to.most.at - own.at);
};

const isStepCovered = (from: number | null, to: number | null) => {
  if (to === null) {
    return true;
  }

  return from !== null && Number.isInteger(from / to);
};

/** A rule for an id takes no empty text, whatever the length says. */
const findLeast = (shape: ShapeOf<"text">) => {
  if (shape.least === 0 && !mayFit("", shape)) {
    return 1;
  }

  return shape.least;
};

/** Whether everything that the one allows is allowed by the other. It says no as well where it cannot tell. */
export const isCovered = {
  length: isLongCovered,
  text: (from: ShapeOf<"text">, to: ShapeOf<"text">) =>
    isLongCovered({ most: from.most, least: findLeast(from) }, to) &&
    to.rules.every((rule) => from.rules.includes(rule)),
  number: (from: ShapeOf<"number">, to: ShapeOf<"number">) =>
    isLeastCovered(from, to) &&
    isMostCovered(from, to) &&
    isStepCovered(from.step, to.step),
};
