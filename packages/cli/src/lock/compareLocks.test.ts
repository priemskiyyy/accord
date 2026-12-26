import { failure, guard, open, query, request } from "@priemskiyyy/accord";
import type { Operation } from "@priemskiyyy/accord";
import { list } from "@priemskiyyy/accord/tools";
import { compareLocks } from "src/lock/compareLocks";
import { createLock } from "src/lock/createLock";
import { createOperation } from "src/testing/createOperation.fixture";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const signedIn = guard("signedIn", {
  isDoor: true,
  fails: [failure("signedOut", 401)],
});

const Folder = z.object({
  id: z.string(),
  name: z.string(),
  color: z.enum(["red", "blue"]),
});

const lockOne = (parts: Partial<Operation>) =>
  createLock([["a.get", createOperation(parts)]]);

const say = (before: Parameters<typeof lockOne>[0], after: typeof before) =>
  compareLocks(lockOne(before), lockOne(after)).map(
    ({ level, path, what }) => `${level} ${path} ${what}`,
  );

test("what somebody reads in CI", () => {
  const version = guard("version", {
    sends: z.object({ app: z.string() }),
    fails: [failure("outdated", 426)],
  });

  const before = {
    folders: {
      get: query({
        input: z.object({}),
        output: Folder,
        fails: [],
        needs: [signedIn],
      }),
      rename: request({
        input: z.object({ id: z.string(), name: z.string() }),
        output: Folder,
        fails: [],
        needs: [signedIn],
      }),
      leave: request({
        input: z.object({}),
        output: z.object({}),
        fails: [],
        needs: [signedIn],
      }),
    },
  };

  const after = {
    folders: {
      get: query({
        input: z.object({}),
        output: Folder.extend({
          color: z.enum(["red", "blue", "green"]),
          icon: z.string(),
        }),
        fails: [],
        needs: [signedIn, version],
      }),
      rename: request({
        input: z.object({
          id: z.string(),
          name: z.string().min(1),
          color: z.enum(["red"]),
        }),
        output: Folder,
        fails: [failure("locked", 423)],
        needs: [signedIn],
      }),
    },
  };

  const [old, now] = [createLock(list(before)), createLock(list(after))];

  expect(compareLocks(old, old)).toEqual([]);
  expect(
    compareLocks(old, now).map(
      ({ level, path, what }) => `${level} ${path} ${what}`,
    ),
  ).toMatchInlineSnapshot(`
    [
      "breaks folders.get an old app hears {"id":"","name":"","color":"green","icon":""}, and cannot read \`color\`",
      "breaks folders.get now needs \`version\`, which an old app does not send",
      "look folders.get can fail with \`outdated\`, which an old app does not know. It hears \`stopped\`",
      "breaks folders.rename an old app sends {"id":"","name":""}, and \`color\` is refused",
      "breaks folders.rename an old app sends {"id":"","name":""}, and \`name\` is refused",
      "look folders.rename can fail with \`locked\`, which an old app does not know. It hears \`stopped\`",
      "breaks folders.leave is gone, and an old app still asks for it",
    ]
  `);
});

describe("what does no harm", () => {
  test.each<[string, Parameters<typeof say>]>([
    [
      "a new field in an answer",
      [{ output: z.object({}) }, { output: Folder }],
    ],
    [
      "a new field that may be missing",
      [{}, { input: z.object({ name: z.string().optional() }) }],
    ],
    [
      "a field that nobody wants any more",
      [{ input: Folder }, { input: Folder.omit({ name: true }) }],
    ],
    [
      "an answer that says more exactly what it is",
      [{ output: z.string() }, { output: z.enum(["red"]) }],
    ],
    [
      "one more of the values that may grow",
      [{ output: open(["red"]) }, { output: open(["red", "blue"]) }],
    ],
    [
      "a field that is not empty any more",
      [
        { output: z.object({ at: z.string().nullable() }) },
        { output: z.object({ at: z.string() }) },
      ],
    ],
    [
      "more than 2, which is from 3 on among whole numbers",
      [
        { input: z.object({ by: z.int().gt(2).lt(9) }) },
        { input: z.object({ by: z.int().min(3).max(8) }) },
      ],
    ],
    [
      "one more kind of thing in a request",
      [
        { input: z.object({ by: z.string() }) },
        { input: z.object({ by: z.union([z.number(), z.string()]) }) },
      ],
    ],
  ])("%s", (_, [before, after]) => {
    expect(say(before, after)).toEqual([]);
  });
});

describe("what breaks an old app", () => {
  const circle = z.object({ type: z.literal("circle"), size: z.number() });
  const square = z.object({ type: z.literal("square"), side: z.number() });

  test.each<[string, Parameters<typeof say>, string[]]>([
    [
      "one more value that may not grow",
      [{ output: z.enum(["red"]) }, { output: z.enum(["red", "blue"]) }],
      ['breaks a.get an old app hears "blue", and cannot read it'],
    ],
    [
      "a field that may be missing now",
      [{ output: Folder }, { output: Folder.partial({ name: true }) }],
      [
        'breaks a.get an old app hears {"id":"","color":"red"}, and cannot read `name`',
      ],
    ],
    [
      "a kind of thing that nobody knew",
      [
        { output: z.array(z.discriminatedUnion("type", [circle])) },
        { output: z.array(z.discriminatedUnion("type", [circle, square])) },
      ],
      [
        'breaks a.get an old app hears [{"type":"square","side":0}], and cannot read `[].type`',
      ],
    ],
    [
      "something deep inside of one kind",
      [
        { output: z.object({ all: z.array(z.union([square, circle])) }) },
        {
          output: z.object({
            all: z.array(
              z.union([square, circle.extend({ size: z.string() })]),
            ),
          }),
        },
      ],
      [
        'breaks a.get an old app hears {"all":[{"type":"circle","size":""}]}, and cannot read `all[].size`',
      ],
    ],
    [
      "half a number",
      [{ output: z.int() }, { output: z.number() }],
      ["breaks a.get an old app hears 0.5, and cannot read it"],
    ],
    [
      "a shorter text",
      [
        { input: z.object({ name: z.string() }) },
        { input: z.object({ name: z.string().max(100) }) },
      ],
      [
        'breaks a.get an old app sends {"name":"xxxxxxxxxx... (101 letters)"}, and `name` is refused',
      ],
    ],
    [
      "a text that has to be an id",
      [
        { input: z.object({ id: z.string() }) },
        { input: z.object({ id: z.uuid() }) },
      ],
      ['breaks a.get an old app sends {"id":""}, and `id` is refused'],
    ],
    [
      "two fields at once",
      [
        { input: z.object({}) },
        { input: z.object({ a: z.string(), b: z.string() }) },
      ],
      [
        "breaks a.get an old app sends {}, and `a` is refused",
        "breaks a.get an old app sends {}, and `b` is refused",
      ],
    ],
    [
      "anything, where only a text is understood",
      [{ output: z.string() }, { output: z.unknown() }],
      ["breaks a.get an old app hears null, and cannot read it"],
    ],
    [
      "a text, where anything is understood",
      [{ output: z.unknown() }, { output: z.string() }],
      [],
    ],
    [
      "a field beside names that anybody may choose",
      [
        { output: z.object({ a: z.string() }).catchall(z.string()) },
        { output: z.object({ a: z.number() }).catchall(z.string()) },
      ],
      ['breaks a.get an old app hears {"a":0}, and cannot read `a`'],
    ],
    [
      "something where nothing was",
      [{ output: z.array(z.never()) }, { output: z.array(z.boolean()) }],
      ["breaks a.get an old app hears [true], and cannot read `[]`"],
    ],
    [
      "names that anybody may choose",
      [
        { output: z.strictObject({ a: z.string().optional() }) },
        { output: z.record(z.string(), z.number()) },
      ],
      [
        'breaks a.get an old app hears {"a":0}, and cannot read `a`',
        'breaks a.get an old app hears {"another":0}, and cannot read `another`',
      ],
    ],
    [
      "one more in a tuple",
      [
        { output: z.tuple([z.string()]) },
        { output: z.tuple([z.string(), z.string()]) },
      ],
      ['breaks a.get an old app hears ["",""], and cannot read it'],
    ],
    [
      "one place of a pair",
      [
        { output: z.tuple([z.string(), z.string()]) },
        { output: z.tuple([z.string(), z.number()]) },
      ],
      ['breaks a.get an old app hears ["",0], and cannot read `[1]`'],
    ],
    [
      "a field that is refused now",
      [{ input: z.object({ a: z.string() }) }, { input: z.strictObject({}) }],
      ['breaks a.get an old app sends {"a":""}, and `a` is refused'],
    ],
  ])("%s", (_, [before, after], said) => {
    expect(say(before, after)).toEqual(said);
  });

  test("two rules that nobody can compare are something to look at", () => {
    expect(
      say(
        { input: z.object({ id: z.string().regex(/^(?=.*q)(?=.*z)\w{9}$/) }) },
        { input: z.object({ id: z.string().regex(/^(?=.*z)(?=.*q)\w{9}$/) }) },
      ),
    ).toEqual([
      expect.stringMatching(
        /^look a\.get an old app may send .* and `id` may be refused\. The two could not be compared$/,
      ),
    ]);
  });
});

describe("guards and failures", () => {
  const app = z.object({ app: z.string() });

  const plain = guard("version", {
    sends: app,
    fails: [failure("outdated", 426)],
  });

  const wantsNumber = guard("version", {
    sends: z.object({ app: z.number() }),
    fails: [failure("outdated", 426)],
  });

  const saysText = guard("version", {
    sends: app,
    fails: [failure("outdated", 426, z.object({ at: z.string() }))],
  });

  const saysNumber = guard("version", {
    sends: app,
    fails: [failure("outdated", 426, z.object({ at: z.number() }))],
  });

  test("a guard that wants something else from the client", () => {
    expect(say({ needs: [plain] }, { needs: [wantsNumber] })).toEqual([
      'breaks a.get an old app sends {"app":""} for `version`, and `app` is refused',
    ]);
  });

  test("a guard that is not there any more does no harm", () => {
    expect(say({ needs: [plain] }, {})).toEqual([]);
  });

  test("the data of a failure", () => {
    expect(say({ needs: [saysText] }, { needs: [saysNumber] })).toEqual([
      'breaks a.get `outdated` says {"at":0}, and an old app cannot read `at`',
    ]);
    expect(say({ needs: [saysText] }, { needs: [plain] })).toEqual([
      "breaks a.get `outdated` comes without the data that an old app reads",
    ]);
    expect(say({ needs: [plain] }, { needs: [saysText] })).toEqual([]);
  });
});

test("a query that has become a request", () => {
  expect(say({ kind: "query" }, { kind: "request" })).toEqual([
    "breaks a.get was a query and is a request now",
  ]);
});

test("a date cannot travel, and is found before anybody wonders", () => {
  expect(() => lockOne({ output: z.object({ at: z.date() }) })).toThrow(
    "the answer of a.get has something in it that cannot travel as JSON",
  );
});
