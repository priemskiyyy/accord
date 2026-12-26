import { createExample } from "src/contract/shape/createExample";
import { fits } from "src/contract/shape/fits";
import { toShape } from "src/contract/zod/toShape";
import { open } from "src/index";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const schemas: { [name: string]: z.ZodType } = {
  text: z.string(),
  "a long text": z.string().min(7).max(9),
  "a prefix": z.string().startsWith("folder_"),
  "a prefix with signs": z.string().startsWith("a.b/"),
  "both ends": z.string().startsWith("a-").endsWith(".png"),
  "a long prefix": z.string().startsWith("folder_").min(20),
  uuid: z.uuid(),
  cuid: z.cuid2(),
  cuid2: z.cuid2(),
  ulid: z.ulid(),
  nanoid: z.nanoid(),
  email: z.email(),
  url: z.url(),
  ipv4: z.ipv4(),
  ipv6: z.ipv6(),
  base64: z.base64(),
  emoji: z.emoji(),
  phone: z.e164(),
  moment: z.iso.datetime(),
  day: z.iso.date(),
  time: z.iso.time(),
  duration: z.iso.duration(),
  letters: z.string().regex(/^[a-z]+$/),
  hex: z.string().regex(/^[0-9a-f]{32}$/),
  number: z.number(),
  "a small number": z.number().gt(3).lt(3.5),
  "a whole number": z.int().min(3),
  "a negative number": z.int().max(-3),
  "a number above another": z.int().gt(3),
  "a number in steps": z.number().min(3).multipleOf(5),
  boolean: z.boolean(),
  null: z.null(),
  nullable: z.string().nullable(),
  literal: z.literal(["a", 1]),
  "one of one": z.union([z.string().min(1)]),
  enum: z.enum(["a", "b"]),
  open: open(["a", "b"]),
  list: z.array(z.string().min(1)).min(2),
  tuple: z.tuple([z.string(), z.number()]),
  object: z.object({ a: z.string(), b: z.string().optional() }),
  "a strict object": z.strictObject({ a: z.string() }),
  "an object with more": z.object({ a: z.string() }).catchall(z.number()),
  record: z.record(z.string(), z.number()),
  "a record with names": z.record(z.enum(["a", "b"]), z.number()),
  "a part of a record": z.partialRecord(z.enum(["a", "b"]), z.number()),
  "a record with a rule for names": z.record(z.string().regex(/^a/), z.int()),
  "nothing at all": z.never(),
  "a list of nothing": z.array(z.never()),
  "a tuple with more": z.tuple([z.string()], z.number()),
  "both of two unions": z.intersection(
    z.union([z.object({ a: z.string() }), z.object({ b: z.string() })]),
    z.union([z.object({ c: z.string() }), z.object({ d: z.string() })]),
  ),
  "a number between two whole ones": z.int().gt(3).lt(4),
  "a union in a union": z.union([z.union([z.null(), z.int()]), z.string()]),
  "a number between two others": z.number().gt(1).lt(1.5).multipleOf(0.25),
  "an old pattern": z.string().regex(/^[a-z\-:]+$/),
  union: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("a"), size: z.number() }),
    z.object({ kind: z.literal("b") }),
  ]),
  both: z.intersection(z.object({ a: z.string() }), z.object({ b: z.int() })),
  unknown: z.unknown(),
  json: z.json(),
};

/** What nobody can compare, or what no value fits. */
const hard = [
  "a record with a rule for names",
  "nothing at all",
  "a tuple with more",
  "both of two unions",
  "a number between two whole ones",
];

describe("an example of a schema", () => {
  test.each(Object.entries(schemas).filter(([name]) => !hard.includes(name)))(
    "%s",
    (_, schema) => {
      const shape = toShape(schema, "it");
      const example = createExample(shape);

      expect(fits(example, shape)).toBe(true);
      expect(schema.safeParse(example).success).toBe(true);
    },
  );

  test.each(hard)("nobody makes one up for %s, and it does not fit", (name) => {
    const shape = toShape(schemas[name] ?? z.never(), "it");

    expect(fits(createExample(shape), shape)).toBe(false);
  });

  test("what nobody can make up does not fit, and so nobody uses it", () => {
    const shape = toShape(z.string().regex(/^Q\d{3}-(?:x|y)$/), "it");

    expect(fits(createExample(shape), shape)).toBe(false);
  });

  test("something that has itself inside is read once, and not again", () => {
    type Folder = { name: string; folders: Folder[] };

    const Folder: z.ZodType<Folder> = z.object({
      name: z.string(),
      folders: z.lazy(() => z.array(Folder)),
    });

    const shape = toShape(z.object({ top: Folder }), "it");

    expect(createExample(shape)).toEqual({ top: { name: "", folders: [] } });

    expect(shape).toMatchObject({
      kind: "checked",
      checks: [expect.stringMatching(/^holds itself: /)],
      shape: {
        fields: {
          top: { shape: { fields: { folders: { shape: { kind: "list" } } } } },
        },
      },
    });

    expect(JSON.stringify(shape).match(/"unclear"/g)).toHaveLength(1);
  });

  test("a pattern of old times", () => {
    const old = z
      .unknown()
      .meta({ type: "string", pattern: String.raw`^[\w-:]+$` });

    expect(fits("a:b", toShape(old, "it"))).toBe(true);
    expect(fits("a b", toShape(old, "it"))).toBe(false);
  });

  test("what somebody wrote by hand", () => {
    const list = {
      kind: "list",
      item: { kind: "anything" },
      least: 0,
      most: null,
    };

    for (const more of [{}, { items: true }, { items: [{}] }]) {
      expect(
        toShape(z.unknown().meta({ type: "array", ...more }), "it"),
      ).toEqual(list);
    }

    expect(
      toShape(
        z.unknown().meta({ type: "object", propertyNames: { enum: ["a"] } }),
        "it",
      ),
    ).toEqual({
      kind: "object",
      fields: { a: { shape: { kind: "anything" }, isNeeded: false } },
      others: "refused",
    });
  });

  test("a schema with a name is read where it is used", () => {
    const Named = z.object({ a: z.string() }).meta({ id: "NamedForATest" });

    expect(toShape(z.array(Named), "it")).toEqual(
      toShape(z.array(z.object({ a: z.string() })), "it"),
    );
  });
});

describe("whether a value fits", () => {
  const values = [
    undefined,
    null,
    true,
    0,
    1,
    3,
    3.2,
    5,
    -4,
    "",
    "a",
    "folder_a",
    "xxxxxxx",
    "https://example.com",
    [],
    ["a", "b"],
    ["a", 1],
    {},
    { a: "x" },
    { a: 1, b: 2 },
    { a: "x", c: 1 },
    { a: "x", c: "y" },
    { kind: "b" },
  ];

  test.each(
    Object.entries(schemas).filter(
      ([name]) =>
        name !== "json" && !name.includes("with more") && !hard.includes(name),
    ),
  )("%s says the same as Zod", (_, schema) => {
    const shape = toShape(schema, "it");

    for (const value of values) {
      expect([value, fits(value, shape)]).toEqual([
        value,
        schema.safeParse(value).success,
      ]);
    }
  });
});

test("a date cannot travel", () => {
  expect(() => toShape(z.object({ at: z.date() }), "The answer")).toThrow(
    "The answer has something in it that cannot travel as JSON. For a moment in time use z.iso.datetime()",
  );
});
