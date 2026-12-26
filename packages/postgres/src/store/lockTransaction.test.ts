import { lockTransaction } from "src/store/lockTransaction";
import { wait } from "src/testing/wait.fixture";
import { afterEach, beforeEach, expect, test } from "vitest";

/** Like the client of postgres.js: a function that has methods, and a savepoint that says how it ended. */
const createClient = () => {
  const asked: string[] = [];

  const ask = async (text: string) => {
    asked.push(text);

    return text;
  };

  const client = Object.assign(ask, {
    unsafe: ask,
    rollback: () => {
      throw new Error("Rollback");
    },
    savepoint: async (
      work: ((inner: typeof ask) => unknown) | string,
      second?: (inner: typeof ask) => unknown,
    ) => {
      const run = typeof work === "string" ? second : work;

      try {
        const value = await run?.(ask);

        asked.push("release");

        return value;
      } catch (error) {
        asked.push("rollback to");
        throw error;
      }
    },
  });

  return { client, asked };
};

const unheard = new Set<unknown>();

const listen = (error: unknown) => {
  unheard.add(error);
};

beforeEach(() => {
  process.on("unhandledRejection", listen);
});

afterEach(async () => {
  // By then Node has told of every error that nobody hears.
  await wait(5);
  process.off("unhandledRejection", listen);
  expect([...unheard]).toEqual([]);
});

test("does all that it did before", async () => {
  const { client, asked } = createClient();
  const { transaction, lock, assertWhole } = lockTransaction(client);

  expect(await transaction("a")).toBe("a");
  expect(await transaction.unsafe("b")).toBe("b");
  expect(await transaction.savepoint((inner) => inner("c"))).toBe("c");
  expect(await transaction.savepoint("name", (inner) => inner("d"))).toBe("d");
  // postgres.js takes a list of questions as well.
  expect(
    await transaction.savepoint((inner) => [inner("e"), inner("f")]),
  ).toEqual(["e", "f"]);
  assertWhole();
  lock();

  expect(asked.filter((text) => text !== "release")).toEqual([
    "a",
    "b",
    "c",
    "d",
    "e",
    "f",
  ]);
});

test("nobody asks it anything after its end, and nothing is thrown before somebody waits", async () => {
  const { client, asked } = createClient();
  const { transaction, lock } = lockTransaction(client);
  const { unsafe } = transaction;
  const inner: ((text: string) => Promise<string>)[] = [];

  await transaction.savepoint((own) => {
    inner.push(own);
  });
  lock();

  const answers = [
    transaction("late"),
    transaction.unsafe("late"),
    unsafe("late"),
    transaction.savepoint((own) => own("late")),
    ...inner.map((ask) => ask("late")),
  ];

  for (const answer of answers) {
    await expect(Promise.resolve(answer)).rejects.toThrow(
      "This transaction is over",
    );
  }

  expect(answers).toHaveLength(5);
  // Only the savepoint before the end.
  expect(asked).toEqual(["release"]);
});

test("a part that somebody has forgotten to wait for saves nothing", async () => {
  const { client, asked } = createClient();
  const { transaction, lock, assertWhole } = lockTransaction(client);

  const part = transaction.savepoint(async (inner) => {
    await wait(10);
    await inner("late");
  });

  expect(assertWhole).toThrow("a part of this transaction was still at work");
  lock();
  await expect(part).rejects.toThrow("This transaction is over");
  // The client would say it to whoever has the connection by then.
  expect(asked).toEqual([]);
});

test("a part that goes on when nobody waits for it any more does not end the process", async () => {
  const { client } = createClient();
  const { transaction, lock } = lockTransaction(client);

  const parts = [transaction.savepoint(() => wait(10))];

  expect(parts).toHaveLength(1);
  lock();
  await wait(20);
});

test("a rollback that the work has caught saves nothing", () => {
  const { client } = createClient();
  const { transaction, assertWhole } = lockTransaction(client);

  assertWhole();
  expect(() => transaction.rollback()).toThrow("Rollback");
  expect(assertWhole).toThrow("because somebody called `rollback`");
});
