import postgresjs from "postgres";
import { postgres } from "src/postgres";
import { createAnswer } from "src/testing/createAnswer.fixture";
import { openDatabase } from "src/testing/openDatabase.fixture";
import { wait } from "src/testing/wait.fixture";
import type { Driver } from "src/types/Driver";
import type { Row } from "src/types/Row";
import type { StoreOptions } from "src/types/StoreOptions";
import { afterAll, beforeEach, describe, expect, test } from "vitest";

const url = await openDatabase("store");
const sql = postgresjs(url, { max: 5, onnotice: () => {} });

type Tx = Parameters<Parameters<typeof sql.begin>[1]>[0];

const real: Driver<Tx> = {
  query: async (text, values, transaction) =>
    (transaction ?? sql).unsafe<Row[]>(text, values),
  transaction: (run) => sql.begin(run),
};

/** A driver where one thing is different. */
const createWith = (other: Partial<Driver<Tx>>, options: StoreOptions = {}) =>
  postgres({ driver: { ...real, ...other }, atOnce: 4, ...options });

const go = (store: ReturnType<typeof createWith>, text = "row") =>
  store.once({ key: "a", input: "1" }, async (tx) => {
    await tx`insert into rows (text) values (${text})`;

    return createAnswer(text);
  });

const readRows = async () =>
  (await sql<{ text: string }[]>`select text from rows`).map(
    ({ text }) => text,
  );

beforeEach(async () => {
  await sql`truncate accord_once, accord_limits, rows`;
});

afterAll(async () => {
  await sql.end();
});

describe("a connection that is lost while the work is saved", () => {
  const lose = () => {
    throw new Error("Connection terminated");
  };

  test("after it was saved: the answer is the one that is saved", async () => {
    const store = createWith({
      transaction: async (run) => {
        await real.transaction(run);
        lose();
      },
    });

    expect(await go(store)).toEqual({
      status: "again",
      answer: createAnswer("row"),
    });
    expect(await readRows()).toEqual(["row"]);
    expect(await go(createWith({}), "other")).toEqual({
      status: "again",
      answer: createAnswer("row"),
    });
  });

  test("before it was saved: it breaks, and the key is free", async () => {
    const store = createWith({
      transaction: (run) =>
        real.transaction(async (tx) => {
          await run(tx);
          lose();
        }),
    });

    await expect(go(store)).rejects.toThrow("Connection terminated");
    expect(await readRows()).toEqual([]);
    expect(await go(createWith({}))).toMatchObject({ status: "done" });
  });
});

describe("what the app has set for its database", () => {
  test("the lock timeout is its own again while the work runs", async () => {
    const seen: unknown[] = [];

    const look = async (tx: Tx | typeof sql) => {
      const [row] = await tx`select current_setting('lock_timeout') as time`;

      seen.push(row?.["time"]);
    };

    await sql`alter database accord_test_store set lock_timeout = '7s'`;

    const other = postgresjs(url, { max: 2, onnotice: () => {} });

    await postgres({ sql: other }).once({ key: "a", input: "" }, async (tx) => {
      await look(tx);

      return createAnswer(1);
    });
    await look(other);
    await other.end();
    await sql`alter database accord_test_store reset lock_timeout`;

    expect(seen).toEqual(["7s", "7s"]);
  });

  test("a time for each statement: whoever waits for longer hears that it is under way", async () => {
    const hurried = postgresjs(url, {
      max: 5,
      onnotice: () => {},
      connection: { statement_timeout: 100 },
    });

    const store = postgres({ sql: hurried });

    const first = store.once({ key: "a", input: "1" }, async () => {
      await wait(300);

      return createAnswer("first");
    });

    await wait(50);

    expect(
      await store.once({ key: "a", input: "1" }, async () => createAnswer(2)),
    ).toEqual({ status: "underWay" });
    expect(await first).toMatchObject({ status: "done" });
    await hurried.end();
  });

  test.each(["repeatable read", "serializable"])(
    "%s: whoever comes second is told to wait, and hears the answer",
    async (level) => {
      const store = createWith({
        transaction: (run) => sql.begin(`isolation level ${level}`, run),
      });

      const all = await Promise.all(Array.from({ length: 4 }, () => go(store)));

      expect(await readRows()).toEqual(["row"]);
      expect(all.filter(({ status }) => status === "done").length).toBe(1);
      expect(all.map(({ status }) => status)).not.toContain("keyReused");
      expect(await go(store)).toMatchObject({ status: "again" });
    },
  );
});

describe("several stores over one client", () => {
  test("share its connections, so that one is always left for `limit`", async () => {
    const one = postgresjs(url, { max: 3, onnotice: () => {} });
    const stores = [postgres({ sql: one }), postgres({ sql: one })];

    const all = await Promise.race([
      Promise.all(
        ["0", "1", "2", "3", "4", "5"].flatMap((key) =>
          stores.map((store, at) =>
            store.once({ key: `${key} ${at}`, input: "" }, async () => {
              await wait(5);
              await store.limit({ name: key, most: 9, long: 60_000 });

              return createAnswer(1);
            }),
          ),
        ),
      ),
      wait(4_000),
    ]);

    await one.end({ timeout: 0 });
    expect(all).toHaveLength(12);
  });

  test("say the same number of them", () => {
    postgres({ sql, atOnce: 2 });

    expect(() => postgres({ sql, atOnce: 3 })).toThrow(
      "Two stores over the same client say 2 and 3 for `atOnce`",
    );
  });
});

describe("limits", () => {
  test("count a question that is late in the time that has begun meanwhile", async () => {
    const store = createWith({});
    const long = 86_400_000;
    const until = (Math.floor(Date.now() / long) + 1) * long;

    // Others are in the next time already, and it is full.
    await sql`insert into accord_limits values ('x', to_timestamp(${(until + long) / 1_000}::float8), 5)`;

    expect(await store.limit({ name: "x", most: 5, long })).not.toBeNull();
    expect(await store.limit({ name: "x", most: 6, long })).toBeNull();
    expect(await store.limit({ name: "x", most: 6, long })).not.toBeNull();
  });

  test.each<"repeatable read" | "serializable">([
    "repeatable read",
    "serializable",
  ])("count each question under %s as well", async (level) => {
    const strict = postgresjs(url, {
      max: 10,
      onnotice: () => {},
      connection: { default_transaction_isolation: level },
    });

    const store = postgres({ sql: strict });

    const all = await Promise.all(
      Array.from({ length: 30 }, () =>
        store.limit({ name: "x", most: 20, long: 86_400_000 }),
      ),
    );

    await strict.end();
    expect(all.filter((one) => one === null)).toHaveLength(20);
  });

  test("whose time is over are forgotten, and the others go on", async () => {
    const store = createWith({});

    await sql`insert into accord_limits values ('old', now() - interval '1 second', 3)`;
    await store.limit({ name: "new", most: 1, long: 86_400_000 });
    await store.forget(new Date());

    expect(await sql`select name from accord_limits`).toEqual([
      { name: "new" },
    ]);
  });

  test("begin again when a new version of the server counts another time", async () => {
    const store = createWith({});
    const ask = (long: number) => store.limit({ name: "x", most: 1, long });

    expect(await ask(86_400_000)).toBeNull();
    expect(await ask(86_400_000)).toBeGreaterThan(Date.now());
    expect(await ask(86_400_000 * 365)).toBeNull();
  });
});

describe("what is wrong is said where the store is made", () => {
  test("a pool with one connection", () => {
    expect(() => postgres({ sql: postgresjs(url, { max: 1 }) })).toThrow(
      "this client has one connection",
    );
  });

  test("as many at once as there are connections", () => {
    expect(() => postgres({ sql, atOnce: 5 })).toThrow(
      "`atOnce` is 5, and this client has 5 connections. Say 4 or less, because `limit` needs one beside them.",
    );
  });

  test("a client that does not say how many it has", () => {
    const silent = {
      unsafe: async () => [],
      begin: async () => {},
      options: {},
    };

    expect(() => postgres({ sql: silent })).toThrow(
      "Say `atOnce`: one less than there are.",
    );
  });

  test.each([0, -1, 1.5, Number.NaN])("%d at once", (atOnce) => {
    expect(() => createWith({}, { atOnce })).toThrow(
      `\`atOnce\` is ${atOnce}, and has to be a whole number from 1 on`,
    );
  });

  test("a patience that is none", () => {
    expect(() => createWith({}, { patience: "0s" })).toThrow(
      '"0s" is no patience. Write it like "5s", at most 24 days.',
    );
  });
});

describe("a driver or a table that is not right", () => {
  test("a transaction that never does its work", async () => {
    const store = createWith({ transaction: async () => {} });

    await expect(go(store)).rejects.toThrow("saved without its work");
  });

  test("an answer that gives no row", async () => {
    const store = createWith({ query: async () => [] });
    const asked = { name: "x", most: 1, long: 1_000 };

    await expect(store.limit(asked)).rejects.toThrow("has given no row");
    expect(await store.forget(new Date())).toBe(0);
  });

  test("a setting that nobody can read is none", async () => {
    const times: unknown[] = [];

    const store = createWith({
      query: async (text, values, transaction) => {
        const rows = await real.query(text, values, transaction);

        if (text.includes("lock_timeout")) {
          times.push(values[0]);

          return [];
        }

        return rows;
      },
    });

    expect(await go(store)).toMatchObject({ status: "done" });
    expect(times).toEqual(["5000ms", "0"]);
  });

  test("a count that is a text is none", async () => {
    const store = createWith({ query: async () => [{ count: "3" }] });

    expect(await store.forget(new Date())).toBe(0);
  });

  test("a table that is not there", async () => {
    await sql`alter table accord_once rename to gone`;

    try {
      await expect(go(createWith({}))).rejects.toThrow(
        'relation "accord_once" does not exist',
      );
    } finally {
      await sql`alter table gone rename to accord_once`;
    }
  });

  test("an answer that somebody else has written", async () => {
    await sql`insert into accord_once (key, input, answer) values ('a', '1', '7')`;

    await expect(go(createWith({}))).rejects.toThrow(
      "this answer was not written by Accord",
    );
  });

  test("a key that is forgotten between two questions is free for the next try", async () => {
    const store = createWith({
      query: async (text, values, transaction) => {
        if (text.startsWith("select input")) {
          return [];
        }

        return real.query(text, values, transaction);
      },
    });

    await go(store);

    expect(await go(store)).toEqual({ status: "underWay" });
  });
});
