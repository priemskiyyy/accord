import {
  createExample,
  fits,
  isImpossible,
  mayFit,
} from "@priemskiyyy/accord/tools";
import type { Shape, ShapeOf } from "@priemskiyyy/accord/tools";
import { createBreak } from "src/lock/createBreak";
import { findTells } from "src/lock/findTells";
import { isCovered } from "src/lock/isCovered";
import { peel } from "src/lock/peel";
import type { Break } from "src/lock/types/Break";

const toOptions = (shape: Shape): Shape[] => {
  const { plain, checks } = peel(shape);

  if (plain.kind !== "either") {
    return [shape];
  }

  if (checks.length === 0) {
    return plain.shapes.flatMap(toOptions);
  }

  return plain.shapes
    .flatMap(toOptions)
    .map((option) => ({ kind: "checked", shape: option, checks }));
};

/** The values that the other side knows one by one. There may be thousands. */
const listValues = (shape: Shape) =>
  new Set(
    toOptions(shape).flatMap((one) => {
      if (one.kind !== "value") {
        return [];
      }

      return [one.value];
    }),
  );

const join = (name: string, at: string) => {
  if (at === "" || at.startsWith("[")) {
    return `${name}${at}`;
  }

  return `${name}.${at}`;
};

/** Puts what is refused into the thing around it. Each field is judged alone, because for its neighbours there may be no example. */
const wrap = (
  one: Break,
  name: string,
  put: (value: unknown) => unknown,
): Break => ({ ...one, at: join(name, one.at), value: put(one.value) });

const breakObjects = (
  from: ShapeOf<"object">,
  to: ShapeOf<"object">,
): Break[] => {
  const base = Object.fromEntries(
    Object.entries(from.fields).flatMap(([name, { shape, isNeeded }]) => {
      if (!isNeeded) {
        return [];
      }

      return [[name, createExample(shape)]];
    }),
  );

  const missing = Object.entries(to.fields).flatMap(
    ([name, { isNeeded }]): Break[] => {
      if (!isNeeded || from.fields[name]?.isNeeded === true) {
        return [];
      }

      return [{ at: name, value: base, isSure: true, rule: null }];
    },
  );

  /** What the other side says about a field of this name. */
  const breakField = (name: string, shape: Shape): Break[] => {
    const theirs = to.fields[name]?.shape ?? to.others;

    if (theirs === "dropped") {
      return [];
    }

    const put = (value: unknown) => ({ ...base, [name]: value });

    if (theirs === "refused") {
      const value = createExample(shape);
      const isSure = !isImpossible(shape);

      return [{ at: name, value: put(value), isSure, rule: null }];
    }

    return findBreaks(shape, theirs).map((one) => wrap(one, name, put));
  };

  const all = [
    ...missing,
    ...Object.entries(from.fields).flatMap(([name, { shape }]) =>
      breakField(name, shape),
    ),
  ];

  const { others } = from;

  if (others === "dropped" || others === "refused") {
    return all;
  }

  // Any name may come, those that only the other side knows as well, and one that nobody knows.
  const names = Object.keys(to.fields).filter(
    (name) => !Object.hasOwn(from.fields, name),
  );

  return [
    ...all,
    ...[...names, "another"].flatMap((name) => breakField(name, others)),
  ];
};

const breakLengths = (from: ShapeOf<"list">, to: ShapeOf<"list">): Break[] => {
  if (isCovered.length(from, to)) {
    return [];
  }

  const item: Shape = { kind: "anything" };
  const one = createBreak({ ...from, item }, { ...to, item });
  const { length } = [one.value].flat();
  const example = createExample(from.item);

  return [{ ...one, value: Array.from({ length }, () => example) }];
};

const breakLists = (all: ShapeOf<"list">, to: ShapeOf<"list">): Break[] => {
  const from = isImpossible(all.item) ? { ...all, most: 0 } : all;
  const lengths = breakLengths(from, to);

  if (from.most === 0) {
    return lengths;
  }

  const rest = Array.from({ length: Math.max(0, from.least - 1) }, () =>
    createExample(from.item),
  );

  return [
    ...lengths,
    ...findBreaks(from.item, to.item).map((one) =>
      wrap(one, "[]", (value) => [value, ...rest]),
    ),
  ];
};

const breakTuple = (from: ShapeOf<"tuple">, items: Shape[]) => {
  const examples = from.items.map(createExample);

  return items.flatMap((item, at) =>
    from.items
      .slice(at, at + 1)
      .flatMap((own) =>
        findBreaks(own, item).map((one) =>
          wrap(one, `[${at}]`, (value) => [
            ...examples.slice(0, at),
            value,
            ...examples.slice(at + 1),
          ]),
        ),
      ),
  );
};

/** What one kind of thing sends, and another one refuses. */
const breakPlain = (own: Shape, other: Shape): Break[] => {
  const [from, to] = [peel(own).plain, peel(other).plain];

  if (to.kind === "anything") {
    return [];
  }

  if (from.kind === "boolean" && to.kind === "boolean") {
    return [];
  }

  if (from.kind === "text" && to.kind === "text" && isCovered.text(from, to)) {
    return [];
  }

  if (
    from.kind === "number" &&
    to.kind === "number" &&
    isCovered.number(from, to)
  ) {
    return [];
  }

  if (from.kind === "object" && to.kind === "object") {
    return breakObjects(from, to);
  }

  if (from.kind === "list" && to.kind === "list") {
    return breakLists(from, to);
  }

  if (from.kind === "tuple" && to.kind === "list") {
    const length = from.items.length;

    if (isCovered.length({ least: length, most: length }, to)) {
      return breakTuple(
        from,
        from.items.map(() => to.item),
      );
    }
  }

  if (from.kind === "tuple" && to.kind === "tuple") {
    if (from.items.length === to.items.length) {
      return breakTuple(from, to.items);
    }
  }

  return [createBreak(own, other)];
};

/** A check is no harm when the other side has it as well. */
const breakPair = (from: Shape, to: Shape): Break[] => {
  const known = new Set(peel(from).checks);
  const value = createExample(from);

  return [
    ...breakPlain(from, to),
    ...peel(to).checks.flatMap((rule) => {
      if (known.has(rule)) {
        return [];
      }

      return [{ at: "", value, isSure: false, rule }];
    }),
  ];
};

const breakValue = (value: unknown, to: Shape): Break[] => {
  if (fits(value, to)) {
    return [];
  }

  return [{ at: "", value, isSure: !mayFit(value, to), rule: null }];
};

/** Holds one thing against each kind that the other side takes. The one that it is meant to be comes first. */
const breakOptions = (from: Shape, options: Shape[]) => {
  const all = options.map((option) => ({
    tells: findTells(from, option),
    isKin: peel(from).plain.kind === peel(option).plain.kind,
    breaks: breakPair(from, option),
  }));

  return [
    ...all.filter(({ isKin, tells }) => isKin && tells.length === 0),
    ...all.filter(({ isKin, tells }) => isKin && tells.length > 0),
    ...all.filter(({ isKin }) => !isKin),
  ].map(({ tells, breaks }) => {
    if (tells.length === 0) {
      return breaks;
    }

    // What else is in a square says nothing to somebody who knows only circles.
    return breaks.filter(({ at }) => tells.includes(at));
  });
};

const breakOne = (from: Shape, to: Shape): Break[] => {
  const { plain } = peel(from);

  const all = breakOptions(from, toOptions(to));

  if (all.some((breaks) => breaks.length === 0)) {
    return [];
  }

  if (plain.kind === "value") {
    return breakValue(plain.value, to);
  }

  if (plain.kind === "boolean") {
    return [true, false].flatMap((isOn) => breakValue(isOn, to));
  }

  const [nearest] = all;

  if (nearest !== undefined && all.length === 1) {
    return nearest;
  }

  // One kind may take what the other one refuses, so each value is held against all of them.
  const held = all.map((breaks) =>
    breaks.map((one) => ({
      ...one,
      isSure: one.isSure && fits(one.value, from) && !mayFit(one.value, to),
    })),
  );

  const best = held.find((breaks) => breaks.every(({ isSure }) => isSure));

  if (best !== undefined) {
    return best;
  }

  const flat = held.flat();
  const whole = createBreak(from, to);

  // The best thing that there is to say.
  return [
    ...flat.filter(({ isSure }) => isSure),
    ...[whole].filter(({ isSure }) => isSure),
    ...flat,
    whole,
  ].slice(0, 1);
};

const isBetter = (one: Break, had: Break | undefined) => {
  if (had === undefined) {
    return true;
  }

  return one.isSure && !had.isSure;
};

/** The sure one of each place. Four new colors are one thing to say. */
const keepOne = (all: Break[]) => {
  const places = new Map<string, Break>();

  for (const one of all) {
    if (isBetter(one, places.get(one.at))) {
      places.set(one.at, one);
    }
  }

  return [...places.values()];
};

/**
 * What `from` allows and `to` refuses. Nothing is found when everything that the one side sends is understood by the other. A field that `to` does not know does no harm when it is dropped.
 */
export const findBreaks = (from: Shape, to: Shape): Break[] => {
  // The same text is the same thing, also where nobody here can read it.
  if (JSON.stringify(from) === JSON.stringify(to)) {
    return [];
  }

  const known = listValues(to);

  const options = toOptions(from).filter((one) => {
    if (one.kind === "value") {
      return !known.has(one.value);
    }

    // What nobody can send breaks nobody.
    return !isImpossible(one);
  });

  return keepOne(options.flatMap((one) => breakOne(one, to)));
};
