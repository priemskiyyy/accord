import { createLock } from "src/lock/createLock";
import { parseLock } from "src/lock/parseLock";
import { createMaker } from "src/testing/createMaker.fixture";
import { createOperation } from "src/testing/createOperation.fixture";
import { createRandom } from "src/testing/createRandom.fixture";
import { expect, test } from "vitest";
import { z } from "zod";

test("every lock that is written can be read again", () => {
  const make = createMaker(createRandom(3));

  for (let turn = 0; turn < 500; turn += 1) {
    const lock = createLock([
      [
        "a.get",
        createOperation({
          input: z.object({ one: make(2).schema }),
          output: make(3).schema,
        }),
      ],
    ]);

    expect(parseLock(JSON.stringify(lock), "accord.lock.json")).toEqual(lock);
  }
});

test.each([
  ["<<<<<<< HEAD", "from Git."],
  ["{}", "from Git: format,"],
  ['{"format":2,"operations":{}}', "from Git: format,"],
  [
    '{"format":1,"operations":{"a.get":{"kind":"query"}}}',
    "from Git: operations.a.get.input,",
  ],
])("%s is no lock", (text, says) => {
  expect(() => parseLock(text, "accord.lock.json")).toThrow(says);
  expect(() => parseLock(text, "accord.lock.json")).toThrow(
    "accord.lock.json is no lock of Accord.",
  );
});
