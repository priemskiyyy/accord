import { drizzle } from "src/drizzle/drizzle";
import { expect, test } from "vitest";

const other = {
  execute: async () => [],
  transaction: async () => {},
};

const withClient = { ...other, $client: { on: "nothing" } };

test("a client that nobody knows does not say how many connections it has", () => {
  expect(() => drizzle({ db: other })).toThrow(
    "Say `atOnce`: one less than there are.",
  );
  expect(() => drizzle({ db: withClient, atOnce: 1 })).not.toThrow();
});
