import { createExample } from "src/contract/shape/createExample";
import { fits } from "src/contract/shape/fits";
import { isImpossible } from "src/contract/shape/isImpossible";
import { toJsonSchema } from "src/contract/zod/toJsonSchema";
import { toShape } from "src/contract/zod/toShape";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const read = (schema: z.ZodType) => toShape(schema, "The input");

/** What stands beside a shape because JSON Schema has no word for it. */
const listChecks = (schema: z.ZodType) => {
  const shape = read(schema);

  if (shape.kind !== "checked") {
    return [];
  }

  return shape.checks;
};

describe("what JSON Schema has no word for is said beside it", () => {
  test.each<[string, z.ZodType, string[]]>([
    ["nothing", z.string().max(3), []],
    [
      "a rule of the app",
      z.string().refine((text) => text !== "all"),
      ['refused by (text) => text !== "all"'],
    ],
    ["a change that a rule comes after", z.string().trim().max(3), ["trim"]],
    ["a change that no rule comes after", z.string().max(3).trim(), []],
    [
      "a change of the app",
      z
        .string()
        .overwrite((text) => text.replace("a", "b"))
        .max(3),
      ['changed by (text) => text.replace("a", "b")'],
    ],
    [
      "two steps",
      z.number().multipleOf(2).multipleOf(3),
      ["refused by steps of 3"],
    ],
    [
      "where an address may lead",
      z.url({ protocol: /^https$/, hostname: /^a\.com$/ }),
      ["refused by protocol /^https$/", "refused by hostname /^a\\.com$/"],
    ],
    ["any address", z.url(), []],
    [
      "how a token is signed",
      z.jwt({ alg: "HS256" }),
      ["refused by alg HS256"],
    ],
    ["any token", z.jwt(), []],
    [
      "a format of the app",
      z.stringFormat("even", (text) => text.length % 2 === 0),
      ["refused by even (text) => text.length % 2 === 0"],
    ],
    ["a format with a pattern", z.stringFormat("a", /^a$/), []],
    [
      "two formats, and the first one has no pattern",
      z.string().check(z.url()).check(z.email()),
      ["refused by format url"],
    ],
    [
      "two formats, and the first one has a pattern",
      z.string().check(z.email()).check(z.url()),
      [],
    ],
    [
      "a kind that has to be the only one",
      z.xor([z.string(), z.number()]),
      ["refused by two of its kinds that fit at once"],
    ],
  ])("%s", (_, schema, checks) => {
    expect(listChecks(schema)).toEqual(checks);
  });

  test("rules at two places are all there", () => {
    const schema = z
      .string()
      .refine((one) => one !== "a")
      .pipe(z.string().refine((two) => two !== "b"));

    expect(listChecks(schema).join("; ")).toContain("one !== ");
    expect(listChecks(schema).join("; ")).toContain("two !== ");
  });
});

test.each([
  [
    z
      .string()
      .toLowerCase()
      .regex(/^[^A-Z]+$/),
    /^[^A-Z]+$/,
  ],
  [
    z
      .string()
      .toUpperCase()
      .regex(/^[^a-z]+$/),
    /^[^a-z]+$/,
  ],
  [z.string().trim().min(3), /^\S{3,}$/],
])("an example is one that the changes leave as it is", (schema, form) => {
  expect(createExample(read(schema))).toMatch(form);
});

test("a default that a clock or a dice has made is not written down", () => {
  const made = z.object({
    at: z.iso.datetime().default(() => new Date().toISOString()),
    day: z.string().default("2027-01-01"),
    key: z.uuid().default(() => crypto.randomUUID()),
    now: z.int().default(() => Date.now()),
    dice: z.number().default(() => Math.random()),
    color: z.string().default("red"),
    many: z.array(z.string()).default([]),
  });

  const { properties = {} } = toJsonSchema(made, "The input");

  expect(
    Object.entries(properties).filter(
      ([, one]) => typeof one === "object" && "default" in one,
    ),
  ).toEqual([
    ["color", { type: "string", default: "red" }],
    ["many", { type: "array", items: { type: "string" }, default: [] }],
  ]);
});

test("nothing can be what never is, and anything else can be something", () => {
  expect(isImpossible({ kind: "unclear", text: "?" })).toBe(false);
  expect(isImpossible(read(z.object({ a: z.never() })))).toBe(true);
  expect(isImpossible(read(z.object({ a: z.never().optional() })))).toBe(false);
});

test("a text that a change would change is not what is sent", () => {
  const Lower = read(z.string().toLowerCase().min(1));
  const Upper = read(z.string().toUpperCase().min(1));

  expect([fits("a", Lower), fits("A", Lower)]).toEqual([true, false]);
  expect([fits("a", Upper), fits("A", Upper)]).toEqual([false, true]);
});

test("a change that can refuse is a rule, and one that cannot is none", () => {
  const Even = z.string().transform((text, context) => {
    if (text.length % 2 === 1) {
      context.addIssue("One too many.");
    }

    return text;
  });

  expect(listChecks(Even)).toEqual([
    expect.stringMatching(/^refused by .*text\.length % 2 === 1/),
  ]);
  expect(listChecks(z.string().transform((text) => text.length))).toEqual([]);
});

test("a schema that holds itself says so beside its own rules", () => {
  const Comment = z.object({
    get answers() {
      return z.array(Comment);
    },
  });

  const Short = Comment.refine(({ answers }) => answers.length < 9);

  expect(listChecks(Short)).toEqual([
    "refused by ({ answers }) => answers.length < 9",
    expect.stringMatching(/^holds itself: /),
  ]);
});

test("a schema that cannot be sent has no JSON Schema", () => {
  expect(() => toJsonSchema(z.date(), "The input of a.b")).toThrow(
    "The input of a.b",
  );
});
