import { fits } from "src/contract/shape/fits";
import { mayFit } from "src/contract/shape/mayFit";
import type { Shape } from "src/contract/shape/types/Shape";
import { expect, test } from "vitest";

const text = (...rules: string[]): Shape => ({
  kind: "text",
  least: 0,
  most: null,
  rules,
});

const checked = (...checks: string[]): Shape => ({
  kind: "checked",
  shape: text(),
  checks,
});

const tenths: Shape = { kind: "number", least: null, most: null, step: 0.1 };

test.each<[string, unknown, Shape]>([
  ["something unclear", 1, { kind: "unclear", text: "" }],
  ["a format that only has a name", "x", text("format:emoji")],
  ["a check that nobody can read", "red", checked("refused by x")],
  ["a change that nobody can read", 5, checked("changed by x")],
  ["0.3 in steps of 0.1", 0.3, tenths],
])("nobody can be sure of %s", (_, value, shape) => {
  expect([fits(value, shape), mayFit(value, shape)]).toEqual([false, true]);
});

test.each<[string, unknown, Shape]>([
  ["another text", "blue", text("^red$")],
  ["a big letter", "RED", text("^red$")],
  ["0.35 in steps of 0.1", 0.35, tenths],
  ["a number", 1, text()],
])("%s is surely refused", (_, value, shape) => {
  expect(mayFit(value, shape)).toBe(false);
});

test("a pattern may look at small and big letters", () => {
  const red = text("/^red$/i");

  expect([fits("RED", red), mayFit("RED", red)]).toEqual([true, true]);
});

test("a text that is cut first is held against the rest after that", () => {
  const short: Shape = {
    kind: "checked",
    shape: { kind: "text", least: 1, most: 3, rules: [] },
    checks: ["trim"],
  };

  expect([fits("red", short), mayFit("red", short)]).toEqual([true, true]);
  expect([fits(" red ", short), mayFit(" red ", short)]).toEqual([false, true]);
  expect([fits("green", short), mayFit("green", short)]).toEqual([
    false,
    false,
  ]);
});
