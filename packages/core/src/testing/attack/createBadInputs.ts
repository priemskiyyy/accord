import { isFields } from "src/contract/utils/isFields";
import { toParts } from "src/contract/utils/toParts";
import { replaceAt } from "src/testing/attack/replaceAt";

const LONG = 100_000;

const VALUES = [
  undefined,
  null,
  0,
  1,
  -1,
  1.5,
  1e308,
  true,
  {},
  [],
  "",
  " ",
  "x",
  "x".repeat(LONG),
  "\u0000",
  "\ud800",
  { $gt: "" },
];

/** Nobody can write such a thing down, and JSON can. */
const PROTO: unknown = JSON.parse('{"__proto__":{"isAdmin":true}}');

const findPlaces = (value: unknown, way: string[] = []): string[][] => {
  if (typeof value !== "object" || value === null) {
    return [way];
  }

  return [
    way,
    ...toParts(value).flatMap(([name, one]) => findPlaces(one, [...way, name])),
  ];
};

const addToFields = (good: unknown, names: string[]) => {
  if (!isFields(good)) {
    return [];
  }

  return [
    { ...good, somethingElse: 1 },
    ...names
      .filter((name) => !(name in good))
      .flatMap((name) => VALUES.map((value) => ({ ...good, [name]: value }))),
  ];
};

/** Every place of a good input, with everything in it that does not belong there. `names` are the fields that the input can have, and an example may lack some of them. */
export const createBadInputs = (good: unknown, names: string[]) => [
  ...findPlaces(good).flatMap((way) =>
    [...VALUES, PROTO].map((value) => replaceAt(good, way, value)),
  ),
  ...addToFields(good, names),
];
