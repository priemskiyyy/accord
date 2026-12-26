import path from "node:path";
import { findWritten } from "src/command/findWritten";
import { expect, test } from "vitest";

test.each([
  ["src/schemas.ts", true],
  ["src/api/api.ts", true],
  ["package.json", true],
  ["node_modules/zod/index.js", false],
  ["dist/index.js", false],
  [".git/index", false],
  ["src/.schemas.ts.swp", false],
])("%s: %s", (name, isOne) => {
  expect(findWritten("shop", name)).toBe(
    isOne ? path.join("shop", name) : null,
  );
});

test("a system that does not say which one means all of them", () => {
  expect(findWritten("shop", null)).toBe("shop");
});
