import { findAt } from "src/contract/utils/findAt";
import { findHome } from "src/contract/utils/findHome";
import { findThings } from "src/contract/utils/findThings";
import { isNewer } from "src/contract/utils/isNewer";
import { list } from "src/contract/utils/list";
import { touches } from "src/contract/utils/touches";
import { parseRate } from "src/guards/parseRate";
import { parseDuration } from "src/guards/parseDuration";
import { anyone, failure, guard, open, pages, query, request } from "src/index";
import {
  api,
  Folder,
  limit,
  plan,
  signedIn,
  within,
} from "src/shop/api.fixture";
import { pretend } from "src/shop/pretend.fixture";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const none = z.object({});

const good = { input: none, output: none, fails: [] };

test("every operation has a path, in the order in which it was written", () => {
  expect(list(api).map(([path]) => path)).toEqual([
    "folders.list",
    "folders.get",
    "folders.create",
    "folders.rename",
    "folders.delete",
    "folders.quotes.list",
    "folders.quotes.add",
    "widget.get",
  ]);
});

test("a folder may be named `kind`", () => {
  expect(list({ kind: { get: api.widget.get } })[0]?.[0]).toBe("kind.get");
});

describe("what a write touches", () => {
  const read = (path: string, from: string[] = []) => ({ path, from });
  const write = (path: string) => ({ path, isGone: false });

  test.each([
    ["its own folder", "folders.rename", read("folders.list"), true],
    ["a folder above", "folders.quotes.add", read("folders.get"), true],
    ["a folder below", "folders.rename", read("folders.quotes.list"), false],
    ["a folder beside", "folders.rename", read("users.me"), false],
    ["what is made of it", "folders.rename", read("a.b", ["folders"]), true],
    [
      "what is made of a folder above",
      "folders.quotes.add",
      read("a.b", ["folders"]),
      true,
    ],
    [
      "what is made of a folder below",
      "folders.rename",
      read("a.b", ["folders.quotes"]),
      false,
    ],
    ["a name that only begins the same", "folder.x", read("folders.x"), false],
  ])("%s", (_, path, query, is) => {
    expect(touches(write(path), query)).toBe(is);
  });

  test("below something that is gone, nothing is left", () => {
    expect(
      touches(
        { path: "folders.delete", isGone: true },
        read("folders.quotes.list"),
      ),
    ).toBe(true);
  });

  test("the home of an operation is its folder", () => {
    expect(findHome("folders.quotes.add")).toBe("folders.quotes");
  });
});

describe("the things in an answer", () => {
  const one = { id: "a" };

  test.each([
    [null, one, []],
    ["one", one, [one]],
    ["one", null, []],
    ["one", [one], []],
    ["gone", one, [one]],
    ["many", [one, one], [one, one]],
    ["many", { items: [one, null], next: null }, [one]],
    ["many", one, []],
    ["many", null, []],
  ] satisfies ["one" | "many" | "gone" | null, unknown, unknown[]][])(
    "%s of %j",
    (as, value, things) => {
      const holds = as === null ? null : { thing: "folder", as, id: "id" };

      expect(findThings({ holds }, value).map(({ fields }) => fields)).toEqual(
        things,
      );
    },
  );
});

describe("what the types refuse is refused at the start as well", () => {
  test("an operation that nobody guards", () => {
    expect(() =>
      query({ ...good, needs: pretend<[typeof signedIn]>([]) }),
    ).toThrow("Say who may come in first");

    expect(() =>
      query({ ...good, needs: pretend<[typeof signedIn]>([plan("pro")]) }),
    ).toThrow("Say who may come in first");
  });

  test("`soon` without a thing to show it on", () => {
    expect(() =>
      request({ ...good, needs: [signedIn], soon: () => ({}) }),
    ).toThrow("`soon` needs `holds`");
  });

  test("a door that reads the input", () => {
    expect(() =>
      guard("early", { isDoor: true, reads: pretend<never>(none) }),
    ).toThrow('"early" is a door and reads the input');
  });

  test("a failure with a name that Accord has", () => {
    expect(() => failure(pretend<"other">("ok"), 409)).toThrow(
      '"ok" is an answer of every operation already',
    );
  });

  test("data that would hide the name of the failure", () => {
    expect(() =>
      failure("full", 409, pretend<never>(z.object({ status: z.string() }))),
    ).toThrow('"status" is the name of the failure "full" itself');
  });

  test("options that do not fit", () => {
    expect(() => plan(pretend<"pro">("gold"))).toThrow("invalid_value");
  });
});

test("a guard knows its place", () => {
  expect(plan("pro")).toMatchObject({
    name: "plan",
    options: "pro",
    after: ["signedIn"],
    follows: [],
    only: null,
    isDoor: false,
  });

  expect(anyone).toMatchObject({ name: "anyone", isDoor: true, fails: [] });
});

test("a long list has a cursor, and its parts say where the next one begins", () => {
  const { input, output, isPaged, kind } = pages({
    input: z.object({ id: z.string() }),
    item: Folder,
    fails: [],
    needs: [signedIn],
  });

  expect([kind, isPaged]).toEqual(["query", true]);
  expect(input.parse({ id: "a" })).toEqual({ id: "a", cursor: null });
  expect(output.parse({ items: [], next: "b" })).toEqual({
    items: [],
    next: "b",
  });
});

test("a value that an old app does not know is `unknown` there", () => {
  const Mood = open(["calm", "brave"]);

  expect(Mood.parse("calm")).toBe("calm");
  expect(Mood.parse("bold")).toBe("unknown");
  expect(Mood.safeParse(1).success).toBe(false);
});

describe("times", () => {
  test.each([
    ["60 per minute", { most: 60, long: 60_000 }],
    ["1000 per hour", { most: 1_000, long: 3_600_000 }],
    ["5 per day", { most: 5, long: 86_400_000 }],
    ["5 per week", null],
    ["0 per day", null],
    ["-5 per day", null],
    ["1.5 per day", null],
    ["five per day", null],
  ])("%s", (text, rate) => {
    expect(parseRate(text)).toEqual(rate);
  });

  test.each([
    ["5s", 5_000],
    ["0.5s", 500],
    ["2m", 120_000],
    ["24d", 2_073_600_000],
    ["0s", null],
    ["25d", null],
    ["-5s", null],
    ["5", null],
    ["soon", null],
    [undefined, null],
  ])("%s", (text, long) => {
    expect(parseDuration(text)).toBe(long);
  });

  test("one that compiles and is none is refused where it is written", () => {
    expect(() => limit("1.5 per day")).toThrow("such as `60 per minute`");
    expect(() => within("25d")).toThrow("such as `5s`");
  });
});

test("what lies at a path", () => {
  const tree = { a: { b: 1 } };
  const isLeaf = (one: unknown): one is number => typeof one === "number";
  const find = (path: string[]) => findAt<number>(tree, path, isLeaf);

  expect(find(["a", "b"])).toBe(1);
  expect(find(["a"])).toBeUndefined();
  expect(find(["a", "b", "c"])).toBeUndefined();
  expect(find(["a", "toString"])).toBeUndefined();
  expect(findAt<number>(undefined, [], isLeaf)).toBeUndefined();
});

test.each([
  [2, 1, true],
  [1, 1, false],
  ["b", "a", true],
  ["a", "b", false],
  ["10", "9", true],
  ["9", "10", false],
  ["18446744073709551616", "18446744073709551615", true],
  ["0007", "7", false],
  ["2026-10-01T00:00:00Z", "2026-09-01T00:00:00Z", true],
  ["2", 1, false],
  [null, undefined, false],
])("whether %j is newer than %j", (one, other, isOne) => {
  expect(isNewer(one, other)).toBe(isOne);
});
