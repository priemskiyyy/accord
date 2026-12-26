import type { Operation } from "src/index";
import { Refusal, view } from "src/tanstack";
import { expect, test } from "vitest";

const offline = { status: "stopped", why: "offline", code: null };

test.each([
  ["nothing yet", undefined, null, { status: "pending" }],
  ["an answer", 1, null, { status: "ok", value: 1, isOld: false }],
  ["an empty answer", null, null, { status: "ok", value: null, isOld: false }],
  ["no answer", undefined, new Refusal(offline, { isPassing: true }), offline],
  [
    "no answer this time",
    1,
    new Refusal(offline, { isPassing: true }),
    { status: "ok", value: 1, isOld: true },
  ],
  [
    "a refusal, whatever was there before",
    1,
    new Refusal({ status: "folderNotFound" }, { isPassing: false }),
    { status: "folderNotFound" },
  ],
  [
    "a mistake of the app, for example in `select`",
    undefined,
    new Error("Oh"),
    { status: "stopped", why: "broken", code: null },
  ],
])("a screen shows %s", (_, data, error, shown) => {
  expect(view<Operation, unknown>({ data, error })).toEqual(shown);
});
