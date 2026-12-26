import { formatValue } from "src/lock/formatValue";
import { expect, test } from "vitest";

test.each<[unknown, string]>([
  [{ a: [1, 2, 3] }, '{"a":[1,2,3]}'],
  [[1, 2, 3, 4], '[1,"... (4 items)"]'],
  ["x".repeat(40), `"${"x".repeat(40)}"`],
  [{ a: "x".repeat(41) }, '{"a":"xxxxxxxxxx... (41 letters)"}'],
])("a value that somebody can read", (value, text) => {
  expect(formatValue(value)).toBe(text);
});
