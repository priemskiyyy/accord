import { isNewer } from "src/contract/utils/isNewer";
import { findFields } from "src/contract/zod/findFields";
import { request } from "src/index";
import { signedIn } from "src/shop/api.fixture";
import { createMockApi } from "src/testing";
import { grow } from "src/testing/mock/grow";
import { mergeFields } from "src/testing/mock/mergeFields";
import { expect, test } from "vitest";
import { z } from "zod";

test.each([[1], ["2026-12-25T10:00:00.000Z"], ["2026-12-25T23:59:59Z"], ["a"]])(
  "after %s comes one that the cache knows as newer",
  (version) => {
    expect(isNewer(grow(version), version)).toBe(true);
  },
);

test("what is no version stays as it is", () => {
  expect(grow(undefined)).toBeUndefined();
});

const Range = z
  .object({ from: z.number(), to: z.number(), name: z.string().optional() })
  .refine(({ from, to }) => from < to);

test.each([
  [
    "both at once, as neither fits alone",
    { from: 5, to: 6 },
    { from: 5, to: 6 },
  ],
  ["what fits, and not what does not", { from: 9, to: 3 }, { from: 1, to: 3 }],
  ["no field that nobody knows", { lost: 1, to: 3 }, { from: 1, to: 3 }],
  [
    "a field that was not there yet",
    { name: "a" },
    { from: 1, to: 2, name: "a" },
  ],
])("a write changes %s", (_, more, after) => {
  expect(mergeFields([Range], { from: 1, to: 2 }, more)).toEqual(after);
});

test("a thing goes on to fit every operation that shows it", () => {
  const Row = z.object({ name: z.string().max(3) });
  const Whole = z.object({ name: z.string(), text: z.string() });
  const thing = { name: "a", text: "b" };

  expect(mergeFields([Row, Whole], thing, { name: "long", text: "c" })).toEqual(
    { name: "a", text: "c" },
  );

  // This one has not been shown as a whole yet, so only the row counts.
  expect(mergeFields([Row, Whole], { name: "a" }, { name: "c" })).toEqual({
    name: "c",
  });
});

test("only an object has fields, and one of several kinds has those of all", () => {
  const Id = z.string();

  expect(findFields(z.string())).toEqual([]);
  expect(
    findFields(
      z.union([
        z.object({ id: Id }),
        z.object({ name: z.number().nullable().optional() }),
      ]),
    ).map(({ name }) => name),
  ).toEqual(["id", "name"]);
  expect(findFields(z.object({ id: Id.optional() }))).toEqual([
    { name: "id", schema: Id },
  ]);
});

test("a thing without a version is changed as well", async () => {
  const Tag = z.object({ id: z.string(), name: z.string() });

  const tags = {
    rename: request({
      input: Tag,
      output: Tag,
      fails: [],
      needs: [signedIn],
      holds: { thing: "tag", as: "one", id: "id" },
    }),
  };

  const { serve } = createMockApi(tags, {
    make: () => ({ id: "tag_1", name: "Old" }),
  });

  const { body } = await serve("rename", {
    headers: new Headers(),
    body: { id: "tag_1", name: "New" },
    sent: {},
  });

  expect(body).toEqual({ status: "ok", value: { id: "tag_1", name: "New" } });
});
