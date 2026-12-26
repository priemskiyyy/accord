import { toHeader } from "src/client/toHeader";
import { expect, test } from "vitest";

test.each([
  { version: { app: "1.4.0" } },
  { name: "Привет, Zoë \u{1F44B}\n\u007F" },
  { plain: 'a "quoted" word' },
])("%j goes through a header and comes back", (value) => {
  const headers = new Headers({ accord: toHeader(value) });

  expect(JSON.parse(headers.get("accord") ?? "")).toEqual(value);
});
