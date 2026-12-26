import type { Trial } from "@priemskiyyy/accord/testing";
import { createProject } from "src/testing/createProject.fixture";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

const took = { half: 1.25, most: 9.96, nearlyAll: 24.6, longest: 80.2 };

const stressed = {
  found: [],
  asked: 1200,
  perSecond: 340,
  took,
  operations: {
    "folders.list": { asked: 1000, took, said: { ok: 1000 } },
    "folders.rename": {
      asked: 200,
      took: { half: 2, most: 3, nearlyAll: 4, longest: 5 },
      said: { ok: 190, folderNotFound: 10 },
    },
  },
};

/** A trial that writes down what it is asked for. */
const createTrial = (found: string[] = [], skipped: string[] = []) => {
  const asked: unknown[] = [];

  const trial: Trial = {
    attack: async (options) => {
      asked.push(options);

      return { found, skipped, asked: 412 };
    },
    stress: async (options) => {
      asked.push(options);

      return { ...stressed, found };
    },
  };

  return { trial, asked };
};

let project: Awaited<ReturnType<typeof createProject>>;

beforeEach(async () => {
  project = await createProject({});
});

afterEach(async () => {
  await project.close();
});

describe("accord attack", () => {
  test("says when nothing is wrong", async () => {
    const { trial, asked } = createTrial();

    await project.putTrial(trial);

    expect(await project.run("attack")).toEqual({
      code: 0,
      said: "412 questions, and nothing is wrong.",
    });
    expect(asked).toEqual([{ only: undefined }]);
  });

  test("says what is wrong and what could not be tried, and fails", async () => {
    const { trial, asked } = createTrial(["a: it is open"], ["b: no example"]);

    await project.putTrial(trial);

    expect(await project.run("attack", "--only", "a.b, c")).toEqual({
      code: 1,
      said: "wrong    a: it is open\nskipped  b: no example",
    });
    expect(asked).toEqual([{ only: ["a.b", "c"] }]);
  });

  test("gives JSON to a program", async () => {
    const { trial } = createTrial(["a: it is open"]);

    await project.putTrial(trial);

    const { code, said } = await project.run("attack", "--json");

    expect(code).toBe(1);
    expect(JSON.parse(said)).toEqual({
      found: ["a: it is open"],
      skipped: [],
      asked: 412,
    });
  });
});

describe("accord stress", () => {
  test("says how long everything took", async () => {
    const { trial, asked } = createTrial();

    await project.putTrial(trial);

    const { code, said } = await project.run("stress");

    expect(code).toBe(0);
    expect(said).toMatchInlineSnapshot(`
      "8 devices, 340 answers in a second

      operation       asked    half  95 of 100  99 of 100  longest  said
      folders.list     1000  1.3 ms    10.0 ms      25 ms    80 ms  ok 1000
      folders.rename    200  2.0 ms     3.0 ms     4.0 ms   5.0 ms  ok 190, folderNotFound 10
      all              1200  1.3 ms    10.0 ms      25 ms    80 ms

      All that they heard can be true.
      "
    `);
    expect(asked).toEqual([{ devices: 8 }]);
  });

  test("hands on what was typed, once for each number of devices", async () => {
    const { trial, asked } = createTrial();

    await project.putTrial(trial);

    const { code, said } = await project.run(
      "stress",
      "--devices=8,32",
      "--only=folders.list",
      "--turns=5",
      "--lasts=30s",
      "--loss=0.25",
      "--seed=0",
      "--patience=5s",
      "--most=10",
    );

    const sizes = {
      only: ["folders.list"],
      turns: 5,
      lasts: "30s",
      loss: 0.25,
      seed: 0,
      patience: "5s",
    };

    expect(code).toBe(0);
    expect(said).toContain("8 devices, 340 answers in a second");
    expect(said).toContain("32 devices, 340 answers in a second");
    expect(asked).toEqual([
      { ...sizes, devices: 8 },
      { ...sizes, devices: 32 },
    ]);
  });

  test("fails when something is wrong, or slow", async () => {
    const { trial } = createTrial(["a: one of two writes was lost"]);

    await project.putTrial(trial);

    const wrong = await project.run("stress");

    expect(wrong.code).toBe(1);
    expect(wrong.said).toContain("wrong  a: one of two writes was lost");

    await project.putTrial(createTrial().trial);

    const slow = await project.run("stress", "--most", "9", "--json");

    expect(slow.code).toBe(1);
    expect(JSON.parse(slow.said)).toEqual([
      {
        ...stressed,
        devices: 8,
        found: [
          "95 of 100 answers have to come within 9 ms, and it took 10 ms",
        ],
      },
    ]);
  });

  test.each([
    ["--devices=0", '--devices takes a whole number, 1 or more, and not "0".'],
    ["--devices=8,", '--devices takes a whole number, 1 or more, and not "".'],
    ["--turns=1.5", '--turns takes a whole number, 1 or more, and not "1.5".'],
    ["--turns=1e3", '--turns takes a whole number, 1 or more, and not "1e3".'],
    ["--loss=1", '--loss takes a number, 0 to 0.9, and not "1".'],
    ["--lasts=30", '--lasts takes whole seconds, such as 30s, and not "30".'],
    [
      "--patience=0s",
      '--patience takes whole seconds, such as 30s, and not "0s".',
    ],
    ["--force", '"stress" takes no --force.'],
  ])("refuses %s", async (option, message) => {
    const { code, said } = await project.run("stress", option);

    expect(code).toBe(2);
    expect(said).toContain(message);
  });
});

describe("the file for trials", () => {
  test("is missing", async () => {
    const { code, said } = await project.run("attack");

    expect(code).toBe(2);
    expect(said).toContain("There is no accord.trial.ts. Write one:");
    expect(said).toContain(
      "export default createTrial(api, { create, samples });",
    );
  });

  test.each([[undefined], [{ attack: 1, stress: 2 }], [{ attack: () => 1 }]])(
    "exports something else: %o",
    async (trial) => {
      await project.putTrial(trial);

      const { code, said } = await project.run("stress");

      expect(code).toBe(2);
      expect(said).toContain(
        "accord.trial.ts exports no trial as its default. Write one:",
      );
    },
  );

  test("may stand somewhere else", async () => {
    await project.close();
    project = await createProject({}, { trial: "tests/trial.ts" });

    const { trial } = createTrial();

    await project.putTrial(trial, "tests/trial.ts");

    expect((await project.run("attack")).code).toBe(0);
  });
});

test("the other commands take none of this", async () => {
  const { code, said } = await project.run("check", "--devices=8");

  expect(code).toBe(2);
  expect(said).toContain('"check" takes no --devices.');
});
