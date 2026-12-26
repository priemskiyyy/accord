import { createExample } from "@priemskiyyy/accord/tools";
import type { Shape, ShapeOf } from "@priemskiyyy/accord/tools";
import { peel } from "src/lock/peel";

/** Nobody wants to wait for a longer one, or to read it. */
const LONG = 100_000;

const ANYTHING = [null, "", "x", 0, 0.5, true, {}, []];

const LETTERS = ["x", "-", "0"];

/** What many a rule wants at the beginning. */
const HEADS = ["", "a", "A"];

const findLengths = (
  from: { least: number },
  to: { least?: number; most?: number | null },
) => {
  const { least = 0, most } = to;

  return [
    from.least,
    Math.max(from.least, least - 1),
    Math.max(from.least, (most ?? 0) + 1),
  ].filter((length) => length <= LONG);
};

const createTexts = (from: ShapeOf<"text">, to: Shape) => [
  ...findLengths(from, to.kind === "text" ? to : {}).flatMap((length) =>
    HEADS.flatMap((head) =>
      LETTERS.map((letter) => `${head}${letter.repeat(length)}`),
    ),
  ),
  createExample(from),
];

const findEnds = ({ least, most }: ShapeOf<"number">) =>
  [least, most].flatMap((bound) => {
    if (bound === null) {
      return [];
    }

    return [bound.at];
  });

const createNumbers = (from: ShapeOf<"number">, to: Shape) => {
  const ends = [
    ...findEnds(from),
    ...(to.kind === "number" ? findEnds(to) : []),
  ];

  const own = from.step ?? 0.5;
  // Between two steps of the other side.
  const half = to.kind === "number" && to.step !== null ? to.step / 2 : 0.5;
  const steps = [own, 2 * own, half, 0.001];

  return [
    createExample(from),
    ...[0, ...ends].flatMap((end) => [
      ...steps.flatMap((step) => [end + step, end - step]),
      end,
      Math.floor(end),
      Math.ceil(end),
    ]),
  ];
};

const createLists = (from: ShapeOf<"list">, to: Shape) => {
  const item = createExample(from.item);

  return findLengths(from, to.kind === "list" ? to : {}).map((length) =>
    Array.from({ length }, () => item),
  );
};

/** Values of the one side that the other one may refuse. The simple ones come first. */
export const createProbes = (own: Shape, other: Shape): unknown[] => {
  const [from, to] = [peel(own).plain, peel(other).plain];

  if (from.kind === "anything") {
    return ANYTHING;
  }

  if (from.kind === "text") {
    return createTexts(from, to);
  }

  if (from.kind === "number") {
    return createNumbers(from, to);
  }

  if (from.kind === "list") {
    return createLists(from, to);
  }

  return [createExample(from)];
};
