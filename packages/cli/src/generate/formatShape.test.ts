import { open } from "@priemskiyyy/accord";
import { toShape } from "@priemskiyyy/accord/tools";
import { formatShape } from "src/generate/formatShape";
import { expect, test } from "vitest";
import { z } from "zod";

const Comment = z.object({
  get answers() {
    return z.array(Comment);
  },
});

test.each<[string, z.ZodType]>([
  ["string", z.string()],
  ["string (1 to 40)", z.string().min(1).max(40)],
  ["string (from 1)", z.string().min(1)],
  ["string (from 1)", z.string().trim().min(1)],
  [
    "string (with a rule of its own)",
    z.string().refine((text) => text !== "all"),
  ],
  ["string (3)", z.string().length(3)],
  ["string (with a pattern)", z.uuid()],
  ["string (uri)", z.url()],
  ["number (from 1)", z.number().min(1)],
  ["number (1 to 2)", z.number().min(1).max(2)],
  ["number", z.number()],
  ["whole number (up to 5)", z.int().max(5)],
  ["number (above 0, below 1)", z.number().gt(0).lt(1)],
  ["number (in steps of 0.5)", z.number().multipleOf(0.5)],
  ["boolean", z.boolean()],
  ["anything", z.unknown()],
  ["nothing", z.never()],
  ["string[]", z.array(z.string())],
  ["string[] (from 1)", z.array(z.string()).min(1)],
  ['("a" | "b")[] (up to 3)', z.array(z.enum(["a", "b"])).max(3)],
  ["[string, number]", z.tuple([z.string(), z.number()])],
  ['"red" | null', z.literal("red").nullable()],
  ['"red" | string', open(["red"])],
  ["{}", z.object({})],
  [
    "{ a: string, b?: number }",
    z.object({ a: z.string(), b: z.number().optional() }),
  ],
  ["{ [name]: number }", z.record(z.string(), z.number())],
  ["{ answers: something[] }", Comment],
])("%s", (text, schema) => {
  expect(formatShape(toShape(schema, "it"))).toBe(text);
});
