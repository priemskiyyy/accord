import { createKey } from "src/client/createKey";
import { afterEach, expect, test, vi } from "vitest";

const FORM =
  /^[\da-f]{8}-[\da-f]{4}-[47][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

afterEach(() => {
  vi.unstubAllGlobals();
});

test.each([
  ["a browser and a server", globalThis.crypto],
  ["React Native", undefined],
  ["a page without HTTPS", {}],
])("%s names each write in another way", (_, crypto) => {
  vi.stubGlobal("crypto", crypto);

  const keys = Array.from({ length: 1_000 }, createKey);

  expect(new Set(keys).size).toBe(1_000);
  expect(keys.every((key) => FORM.test(key))).toBe(true);
});
