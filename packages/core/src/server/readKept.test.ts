import { readKept } from "src/server/readKept";
import { expect, test } from "vitest";

const answer = { http: 200, body: { status: "ok", value: 1 } };
const row = { input: "1", answer: JSON.stringify(answer) };

test.each([
  ["the same input", row, { status: "again", answer }],
  ["another input", { ...row, input: "2" }, { status: "keyReused" }],
  ["work that goes on", { ...row, answer: null }, { status: "underWay" }],
  ["a row that is gone", undefined, { status: "underWay" }],
])("%s", (_, had, kept) => {
  expect(readKept(had, "1")).toEqual(kept);
});

test.each(["7", "null", "{}", '{"http":200}'])(
  "%s was written by somebody else",
  (text) => {
    expect(() => readKept({ ...row, answer: text }, "1")).toThrow(
      "this answer was not written by Accord",
    );
  },
);
