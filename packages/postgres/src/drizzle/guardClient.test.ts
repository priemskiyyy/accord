import { guardClient } from "src/drizzle/guardClient";
import { expect, test } from "vitest";

const createClient = () => {
  const heard: unknown[] = [];

  const client = {
    count: 0,
    query: async (text: string) => {
      heard.push(text);

      return text;
    },
  };

  return { client, heard };
};

test("a client of pg is locked when it goes back to its pool, and not before", async () => {
  const { client, heard } = createClient();
  let released = 0;

  const session = {
    client: {
      ...client,
      release: () => {
        released += 1;
      },
    },
  };

  const lock = guardClient({ session });

  lock();

  const { client: guarded } = session;

  // Drizzle saves over it after the work.
  expect(await guarded.query("commit")).toBe("commit");
  guarded.release();

  await expect(guarded.query("late")).rejects.toThrow(
    "This transaction is over",
  );
  expect({ released, heard }).toEqual({ released: 1, heard: ["commit"] });
});

test("any other client is locked when the work is over", async () => {
  const { client, heard } = createClient();
  const session = { client };
  const lock = guardClient({ session });
  const { client: guarded } = session;

  expect(guarded.count).toBe(0);
  expect(await guarded.query("work")).toBe("work");

  lock();

  await expect(guarded.query("late")).rejects.toThrow(
    "This transaction is over",
  );
  expect(heard).toEqual(["work"]);
});

test.each([
  null,
  {},
  { session: null },
  { session: {} },
  { session: { client: 1 } },
])("a Drizzle that has no client there stays as it is: %j", (transaction) => {
  const before = JSON.stringify(transaction);

  guardClient(transaction)();

  expect(JSON.stringify(transaction)).toBe(before);
});
