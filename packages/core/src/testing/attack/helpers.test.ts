import { createBadInputs } from "src/testing/attack/createBadInputs";
import { createUnknownId } from "src/testing/attack/createUnknownId";
import { cut } from "src/testing/attack/cut";
import { replaceAt } from "src/testing/attack/replaceAt";
import { describe, expect, test } from "vitest";

describe("an id that nothing has", () => {
  test.each([
    ["folder_ada", "folder_hkh"],
    ["1", "8"],
    ["AB-12", "HI-89"],
    ["0198c1f0-0000-7000-8000-00000000000z", null],
  ])("%s", (id, wanted) => {
    const isGood = (one: string | number) =>
      wanted === null || (typeof one === "string" && one !== id);

    const other = createUnknownId(id, isGood);

    expect(other).not.toBe(id);
    expect(`${other}`).toHaveLength(id.length);
  });

  test("a number", () => {
    expect(createUnknownId(1, () => true)).toBe(1_000_004);
  });

  test("none that is good", () => {
    expect(createUnknownId("---", () => true)).toBeUndefined();
    expect(createUnknownId("a1", () => false)).toBeUndefined();
  });
});

describe("another value in one place", () => {
  const value = { a: [{ b: 1 }, { b: 2 }], c: "x" };

  test("deep inside", () => {
    expect(replaceAt(value, ["a", "1", "b"], 3)).toEqual({
      a: [{ b: 1 }, { b: 3 }],
      c: "x",
    });
  });

  test("the whole", () => {
    expect(replaceAt(value, [], null)).toBeNull();
  });

  test("a place that is not there", () => {
    expect(replaceAt(value, ["c", "d"], 1)).toEqual(value);
    expect(replaceAt(value, ["a", "7"], 1)).toEqual(value);
  });

  test("a field that nobody has filled in", () => {
    expect(replaceAt(value, ["e"], 1)).toEqual({ ...value, e: 1 });
  });
});

test("a good input that is only a text is made bad as well", () => {
  expect(createBadInputs("folder", [])).toContain(null);
  expect(createBadInputs({ id: "a" }, [])).toContainEqual({
    id: "a",
    somethingElse: 1,
  });
});

test("a field that the example does not have is made bad as well", () => {
  const inputs = createBadInputs({ id: "a" }, ["id", "cursor"]);

  expect(inputs).toContainEqual({ id: "a", cursor: "" });
  expect(inputs).toContainEqual({ id: "a", cursor: null });
});

test("a long value is cut", () => {
  expect(cut("x".repeat(200))).toHaveLength(81);
  expect(cut(undefined)).toBe("nothing");
  expect(cut({ a: 1 })).toBe('{"a":1}');
});
