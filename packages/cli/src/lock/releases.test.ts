import { failure, guard, open } from "@priemskiyyy/accord";
import type { Operation } from "@priemskiyyy/accord";
import { version } from "@priemskiyyy/accord/guards";
import { compareLocks } from "src/lock/compareLocks";
import { createLock } from "src/lock/createLock";
import { createOperation } from "src/testing/createOperation.fixture";
import { expect, test } from "vitest";
import { z } from "zod";

const signedIn = guard("signedIn", { isDoor: true });

const folder = {
  id: z.string(),
  name: z.string().max(40),
  kind: open(["a", "b"]),
  color: z.enum(["red", "blue"]),
};

const change = { name: z.string().max(40) };

const before: Partial<Operation> = {
  input: z.object(change),
  output: z.object(folder),
  fails: [],
  needs: [signedIn],
  kind: "request",
  twice: "harmless",
};

const lock = (parts: Partial<Operation>, others: [string, Operation][] = []) =>
  createLock([
    ["folders.change", createOperation({ ...before, ...parts })],
    ...others,
  ]);

const listLevels = (after: ReturnType<typeof createLock>) =>
  compareLocks(lock({}), after).map(({ level }) => level);

const { color: _color, ...withoutColor } = folder;

/** The table of `docs/releases.md`, row by row. */
test.each<[string, Partial<Operation>, string[]]>([
  [
    "a new field in an output",
    { output: z.object({ ...folder, more: z.string() }) },
    [],
  ],
  [
    "a new field in an input that may be left out",
    { input: z.object({ ...change, more: z.string().optional() }) },
    [],
  ],
  [
    "a new field in an input that has to be there",
    { input: z.object({ ...change, more: z.string() }) },
    ["breaks"],
  ],
  [
    "a field that is gone from an output",
    { output: z.object(withoutColor) },
    ["breaks"],
  ],
  [
    "a field of an output that may be empty now",
    { output: z.object({ ...folder, name: z.string().max(40).nullable() }) },
    ["breaks"],
  ],
  [
    "a stricter input",
    { input: z.object({ name: z.string().max(20) }) },
    ["breaks"],
  ],
  [
    "a looser output",
    { output: z.object({ ...folder, name: z.string().max(80) }) },
    ["breaks"],
  ],
  [
    "a new value of `open` in an output",
    { output: z.object({ ...folder, kind: open(["a", "b", "c"]) }) },
    [],
  ],
  [
    "a new value of `z.enum` in an output",
    {
      output: z.object({ ...folder, color: z.enum(["red", "blue", "green"]) }),
    },
    ["breaks"],
  ],
  ["a new failure", { fails: [failure("gone", 410)] }, ["look"]],
  [
    "a new guard that wants to hear something",
    { needs: [signedIn, version] },
    ["breaks", "look"],
  ],
  ["a request that is no longer safe twice", { twice: null }, ["breaks"]],
  [
    "a new `refine`",
    { input: z.object({ name: change.name.refine((name) => name !== "q") }) },
    ["look"],
  ],
  [
    "a new `trim` before a check",
    { input: z.object({ name: z.string().trim().max(40) }) },
    ["look"],
  ],
])("%s", (_name, parts, levels) => {
  expect(listLevels(lock(parts))).toEqual(levels);
});

test("a new operation, one that is gone, and one with another name", () => {
  const other = createOperation(before);

  expect(listLevels(lock({}, [["folders.more", other]]))).toEqual([]);
  expect(listLevels(createLock([]))).toEqual(["breaks"]);
  expect(listLevels(createLock([["folders.rename", other]]))).toEqual([
    "breaks",
  ]);
});
