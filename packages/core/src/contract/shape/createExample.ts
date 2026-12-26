import { fits } from "src/contract/shape/fits";
import { matchShape } from "src/contract/shape/matchShape";
import type { Bound } from "src/contract/shape/types/Bound";
import type { Shape } from "src/contract/shape/types/Shape";
import type { ShapeOf } from "src/contract/shape/types/ShapeOf";

/** One of each thing that has a form of its own. */
const TEXTS = [
  "2027-01-01T00:00:00Z",
  "2027-01-01",
  "2027-01",
  "12:00:00",
  "12:00",
  "PT1H",
  "00000000-0000-4000-8000-000000000000",
  "01941f29-7c00-7000-8000-000000000000",
  "ada@example.com",
  "https://example.com",
  "192.0.2.1",
  "2001:db8::1",
  "192.0.2.0/24",
  "2001:db8::/32",
  "01ARZ3NDEKTSV4RRFFQ69G5FAV",
  "cjld2cjxh0000qzrmn831i7rn",
  "V1StGXR8_Z5jdHi6B-myT",
  "+4930123456",
  "eHh4",
  "en-US",
  "\u{1F44B}",
  "a",
  "A",
  "1",
  "aA1!",
  "a1",
  "A1",
];

const PLAIN = String.raw`(?:[\w \-/:@#]|\\\W)*`;

/** The words that a rule begins and ends with, such as `folder_` in `^folder_.*`. */
const readEnds = (rules: string[]) => {
  const find = (form: RegExp) =>
    rules
      .map((rule) => form.exec(rule)?.[1] ?? "")
      .join("")
      .replaceAll("\\", "");

  return {
    start: find(new RegExp(`^\\^(${PLAIN})`)),
    end: find(new RegExp(`(${PLAIN})\\$$`)),
  };
};

const createText = (shape: ShapeOf<"text">) => {
  const { least, rules } = shape;

  if (rules.length === 0) {
    return "x".repeat(least);
  }

  const { start, end } = readEnds(rules);

  const candidates = [
    "",
    ...TEXTS,
    ...["a", "1", "A"].flatMap((letter) => [
      letter.repeat(least),
      `${start}${letter.repeat(Math.max(1, least - start.length - end.length))}${end}`,
      ...[2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 21, 24, 25, 26, 32, 36, 64].map(
        (long) => letter.repeat(long),
      ),
    ]),
  ];

  // Nobody can make a text for every rule. Whoever asks looks whether it fits.
  return candidates.find((text) => fits(text, shape)) ?? "x".repeat(least);
};

const createNumber = (shape: ShapeOf<"number">) => {
  const { least, most, step } = shape;
  const size = step ?? 1;

  const near = (bound: Bound | null) => {
    if (bound === null) {
      return [];
    }

    const whole = Math.round(bound.at / size) * size;

    return [bound.at, whole, whole + size, whole - size];
  };

  const candidates = [
    0,
    ...near(least),
    ...near(most),
    ((least?.at ?? 0) + (most?.at ?? 0)) / 2,
  ];

  return candidates.find((value) => fits(value, shape)) ?? 0;
};

/** The simplest value of a shape. Not every rule can be fulfilled by looking at it, so ask `fits` before you use it. */
export const createExample = (shape: Shape): unknown =>
  matchShape<Shape["kind"], unknown>(shape, {
    anything: () => null,
    unclear: () => null,
    checked: ({ shape: inner }) => createExample(inner),
    value: ({ value }) => value,
    boolean: () => true,
    text: createText,
    number: createNumber,
    list: ({ item, least }) =>
      Array.from({ length: least }, () => createExample(item)),
    tuple: ({ items }) => items.map(createExample),
    either: ({ shapes }) => {
      const all = shapes.map(createExample);
      const best = all.findIndex((one) => fits(one, shape));

      return all[Math.max(0, best)];
    },
    object: ({ fields }) =>
      Object.fromEntries(
        Object.entries(fields).flatMap(([name, field]) => {
          if (!field.isNeeded) {
            return [];
          }

          return [[name, createExample(field.shape)]];
        }),
      ),
  });
