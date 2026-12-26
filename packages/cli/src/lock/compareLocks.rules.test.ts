import { failure, guard, open } from "@priemskiyyy/accord";
import type { Operation } from "@priemskiyyy/accord";
import { once } from "@priemskiyyy/accord/guards";
import { compareLocks } from "src/lock/compareLocks";
import { createLock } from "src/lock/createLock";
import { createOperation } from "src/testing/createOperation.fixture";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const lockOne = (parts: Partial<Operation>) =>
  createLock([["a.get", createOperation(parts)]]);

const say = (before: Partial<Operation>, after: Partial<Operation>) =>
  compareLocks(lockOne(before), lockOne(after)).map(
    ({ level, what }) => `${level} ${what}`,
  );

const levels = (before: Partial<Operation>, after: Partial<Operation>) =>
  compareLocks(lockOne(before), lockOne(after)).map(({ level }) => level);

const field = (schema: z.ZodType) => z.object({ a: schema });

const Name = z.string().meta({ id: "NameOfRules" });
const Long = z.string().max(100);

describe("an input that takes less is seen, whatever makes it stricter", () => {
  test.each<[string, z.ZodType, z.ZodType]>([
    [
      "a rule of its own",
      z.string(),
      z.string().refine((text) => text !== "q"),
    ],
    [
      "another rule of its own",
      z.string().refine((text) => text !== "p"),
      z.string().refine((text) => text !== "q"),
    ],
    ["a text is cut before", z.string().min(1), z.string().trim().min(1)],
    [
      "only some addresses",
      z.url(),
      z.url({ protocol: /^https$/, hostname: /example/ }),
    ],
    ["only addresses of the web", z.url(), z.httpUrl()],
    [
      "an address beside a pattern",
      z.string().regex(/^h/),
      z.url().regex(/^h/),
    ],
    [
      "names that are short",
      z.record(z.string(), z.int()),
      z.record(Long, z.int()),
    ],
    [
      "names with a rule",
      z.record(z.string(), z.int()),
      z.record(z.url(), z.int()),
    ],
    [
      "two steps",
      z.number().multipleOf(2),
      z.number().multipleOf(2).multipleOf(3),
    ],
    [
      "one kind and no other",
      z.union([z.string(), Long]),
      z.xor([z.string(), Long]),
    ],
    ["words for yes and no", z.string(), z.stringbool()],
    ["a key of another kind", z.jwt(), z.jwt({ alg: "ES256" })],
    [
      "something behind a change",
      z.string(),
      z
        .string()
        .transform((text) => text.length)
        .pipe(z.int().max(3)),
    ],
    [
      "a change that may refuse",
      z.string(),
      z.string().transform((text, context) => {
        context.addIssue("no");

        return text;
      }),
    ],
    [
      "a rule that comes later",
      z.string(),
      z.string().superRefine((_, context) => {
        context.addIssue("no");
      }),
    ],
  ])("%s", (_, was, is) => {
    expect(levels({ input: field(was) }, { input: field(is) })).toEqual([
      "look",
    ]);
    expect(levels({ input: field(is) }, { input: field(is) })).toEqual([]);
  });

  test.each<[string, z.ZodType, z.ZodType, string]>([
    [
      "only small letters",
      z.string().regex(/^[a-z]+$/i),
      z.string().regex(/^[a-z]+$/),
      "A",
    ],
    ["a named one that is shorter now", Name, Name.max(5), "xxxxxx"],
    [
      "one of a few names",
      z.record(z.string(), z.int()),
      z.record(z.literal("x"), z.int()),
      "",
    ],
  ])("%s, for sure", (_, was, is) => {
    expect(levels({ input: field(was) }, { input: field(is) })).toContain(
      "breaks",
    );
  });

  test("says which rule it is", () => {
    expect(
      say(
        { input: field(z.string()) },
        { input: field(z.string().refine((text) => text !== "q")) },
      ),
    ).toEqual([
      'look `a` has a rule now that nobody here can read: refused by (text) => text !== "q"',
    ]);
  });
});

describe("a rule that is not new does no harm", () => {
  const Period = z
    .object({ from: z.string(), to: z.string() })
    .refine(({ from, to }) => from < to);

  test.each<[string, Partial<Operation>, Partial<Operation>]>([
    ["one that is gone", { input: Period }, { input: z.object({}) }],
    [
      "one more that may be missing beside it",
      { input: Period },
      { input: Period.safeExtend({ more: z.string().optional() }) },
    ],
    [
      "a change with nothing after it",
      { input: field(z.string()) },
      { input: field(z.string().trim()) },
    ],
    [
      "a change that refuses nothing",
      { input: field(z.string()) },
      { input: field(z.string().transform((text) => text.length)) },
    ],
    [
      "one that takes everything",
      { input: field(z.string()) },
      { input: field(z.enum(["x"]).catch("x")) },
    ],
    [
      "a field that takes everything, and nothing",
      { input: z.object({}) },
      { input: field(z.string().catch("x")) },
    ],
    [
      "a field that is filled in",
      { output: field(z.string()) },
      { output: field(z.string().default("x")) },
    ],
    [
      "a field that is filled in before it is read",
      { output: field(z.string()) },
      { output: field(z.string().prefault("x")) },
    ],
    [
      "a field that the app has always filled in",
      { input: field(z.string().default("x")) },
      { input: field(z.string()) },
    ],
    [
      "a failure that fills in a field",
      { fails: [failure("full", 409, z.object({ a: z.string() }))] },
      {
        fails: [failure("full", 409, z.object({ a: z.string().default("x") }))],
      },
    ],
    [
      "one more of the values that may grow, in an input as well",
      { input: field(open(["x"])), output: field(open(["x"])) },
      { input: field(open(["x", "y"])), output: field(open(["x", "y"])) },
    ],
  ])("%s", (_, before, after) => {
    expect(say(before, after)).toEqual([]);
  });

  test("a value that may grow says `unknown` to an app that reads only a few", () => {
    expect(
      say({ output: field(z.enum(["x"])) }, { output: field(open(["x"])) }),
    ).toEqual(['breaks an old app hears {"a":"unknown"}, and cannot read `a`']);
  });

  test("something that is read as another thing is no sure break", () => {
    expect(
      levels({ input: field(z.string()) }, { input: field(z.coerce.number()) }),
    ).toEqual(["look"]);
    expect(
      levels(
        { input: field(z.string()) },
        { input: field(z.preprocess((text) => text ?? "", z.string().max(3))) },
      ),
    ).toEqual(["look"]);
    expect(
      levels(
        { input: field(z.string().toUpperCase()) },
        { input: field(z.string().regex(/^[^a-z]*$/)) },
      ),
    ).toEqual(["look"]);
    expect(
      levels(
        { input: field(z.string()) },
        {
          input: field(
            z
              .string()
              .toUpperCase()
              .regex(/^[^a-z]*$/),
          ),
        },
      ),
    ).toEqual(["look"]);
  });
});

describe("each field is judged alone", () => {
  const Nobody = z.string().regex(/^(?=.*q)(?=.*z)\w{9}$/);

  test.each<[string, z.ZodType]>([
    ["an id by time", z.uuidv7()],
    ["five digits", z.string().regex(/^\d{5}$/)],
    ["something that nobody can make up", Nobody],
    ["something with a rule", z.string().refine((text) => text.length === 7)],
  ])("beside %s", (_, beside) => {
    const was = z.object({
      id: beside,
      name: z.string(),
      list: z.array(beside),
    });

    expect(
      levels({ output: was }, { output: was.omit({ name: true }) }),
    ).toEqual(["breaks"]);
    expect(
      levels(
        { input: was },
        { input: was.safeExtend({ more: z.string(), name: Long }) },
      ),
    ).toEqual(["breaks", "breaks"]);
    expect(
      levels(
        { input: was },
        { input: was.safeExtend({ list: z.array(beside).max(3) }) },
      ),
    ).toEqual(["breaks"]);
  });

  test("a thing that cannot be sent breaks nobody", () => {
    expect(
      say(
        { input: z.object({ a: z.never(), b: z.string() }) },
        { input: z.object({ a: z.never(), b: z.int(), c: z.string() }) },
      ),
    ).toEqual([]);
  });

  test("two that cannot be compared are not said to be refused", () => {
    expect(
      say(
        { input: field(Nobody) },
        { input: field(z.string().regex(/^(?=.*z)(?=.*q)\w{9}$/)) },
      ),
    ).toEqual([
      expect.stringMatching(
        /^look an old app may send .*, and `a` may be refused\. The two could not be compared$/,
      ),
    ]);
  });
});

describe("what the client does after a lost answer", () => {
  const signedIn = guard("signedIn", { isDoor: true, fails: [] });

  const keeps: Partial<Operation> = {
    kind: "request",
    needs: [signedIn, once({ after: [signedIn] })],
  };

  const plain: Partial<Operation> = { kind: "request", needs: [signedIn] };

  test("a request that is no longer safe is done twice by an old app", () => {
    const said = [
      "breaks can no longer be sent twice, and an old app sends it again when an answer is lost",
    ];

    expect(say(keeps, plain)).toEqual(said);
    expect(say({ ...plain, twice: "harmless" }, plain)).toEqual(said);
  });

  test("one that is safe in another way, or for the first time, does no harm", () => {
    expect(say({ ...plain, twice: "harmless" }, keeps)).toEqual([
      expect.stringContaining("which an old app does not send"),
      expect.stringContaining("look can fail with"),
      expect.stringContaining("look can fail with"),
    ]);
    expect(say(plain, { ...plain, twice: "harmless" })).toEqual([]);
  });
});

describe("things that lie in each other", () => {
  type Kinds = { [name: string]: z.ZodType };

  /** So many kinds, and each of them may hold every one. */
  const createKinds = (many: number, more: z.ZodRawShape = {}) => {
    const kinds: Kinds = {};

    for (let at = 0; at < many; at += 1) {
      kinds[`kind${at}`] = z.object({
        type: z.literal(`kind${at}`),
        ...(at === many - 1 ? more : {}),
        get inside() {
          return z.array(z.union(Object.values(kinds))).optional();
        },
      });
    }

    return z.object({ all: z.array(z.union(Object.values(kinds))) });
  };

  test("twenty kinds make a small lock, and quickly", () => {
    const start = performance.now();
    const text = JSON.stringify(lockOne({ output: createKinds(20) }));

    expect(performance.now() - start).toBeLessThan(2000);
    expect(text.length).toBeLessThan(200_000);
  });

  test("a change deep inside is seen", () => {
    const three = { output: createKinds(3) };

    expect(levels(three, { output: createKinds(3) })).toEqual([]);
    expect(
      levels(
        { output: createKinds(3, { more: z.string() }) },
        { output: createKinds(3, { more: z.string().max(3) }) },
      ),
    ).toContain("look");
    expect(
      levels(three, {
        output: createKinds(3, { more: z.string().refine(() => true) }),
      }),
    ).toContain("look");
  });
});

test("one more field beside something that holds anything does no harm", () => {
  const one = z.object({ more: z.json() });

  expect(
    say({ output: one }, { output: one.extend({ name: z.string() }) }),
  ).toEqual([]);
  expect(
    say({ input: one }, { input: z.object({ more: z.string() }) }),
  ).toEqual(['breaks an old app sends {"more":0}, and `more` is refused']);
});

test("many values are compared quickly", () => {
  const values = Array.from({ length: 10_000 }, (_, at) => `v${at}`);
  const [was, is] = [z.enum(values), z.enum([...values, "more"])];
  const start = performance.now();

  expect(levels({ output: field(was) }, { output: field(is) })).toEqual([
    "breaks",
  ]);
  expect(performance.now() - start).toBeLessThan(1500);
});

test("two rules that nobody can compare are said as what may be", () => {
  const Code = z.string().regex(/^\d(?=a)\w+$/);
  const Other = z.string().regex(/^\d(?=b)\w+$/);

  expect(say({ input: field(Code) }, { input: field(Other) })).toEqual([
    expect.stringMatching(
      /^look an old app may send .*, and `a` may be refused/,
    ),
  ]);
  expect(say({ output: field(Code) }, { output: field(Other) })).toEqual([
    expect.stringMatching(
      /^look an old app may hear .*, and may not be able to read `a`/,
    ),
  ]);
  expect(
    say(
      { fails: [failure("odd", 409, z.object({ a: Code }))] },
      { fails: [failure("odd", 409, z.object({ a: Other }))] },
    ),
  ).toEqual([
    expect.stringMatching(
      /^look `odd` may say .*, and an old app may not be able to read `a`/,
    ),
  ]);
});

test("a list that is always empty breaks what wants something in it", () => {
  expect(
    say(
      { input: field(z.array(z.never())) },
      { input: field(z.array(z.string()).min(1)) },
    ),
  ).toEqual(['breaks an old app sends {"a":[]}, and `a` is refused']);
  expect(
    say(
      { input: field(z.array(z.never())) },
      { input: field(z.array(z.string())) },
    ),
  ).toEqual([]);
});
