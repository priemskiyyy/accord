import type { Answer } from "@priemskiyyy/accord";
import { testStore } from "@priemskiyyy/accord/testing";
import { d1 } from "src/d1";
import { schema } from "src/schema";
import { createFakeD1 } from "src/testing/createFakeD1.fixture";
import type { D1Tx } from "src/types/D1Tx";
import { describe, expect, test, vi } from "vitest";

const DAY = 86_400_000;

const open = () => {
  const { db, sqlite, network } = createFakeD1();

  sqlite.exec(schema);
  // A migration may run twice.
  sqlite.exec(schema);
  sqlite.exec("create table rows (text text not null)");

  return {
    db,
    sqlite,
    network,
    store: d1({ db }),
    insert: (text: string) =>
      db.prepare("insert into rows (text) values (?1)").bind(text),
    readRows: () =>
      sqlite
        .prepare("select text from rows order by text")
        .all()
        .map(({ text }) => {
          if (typeof text !== "string") {
            throw new Error("The table has texts only.");
          }

          return text;
        }),
  };
};

const createAnswer = (value: unknown): Answer => ({
  http: 200,
  body: { status: "ok", value },
});

testStore({
  test,
  create: async () => {
    const { db, store, insert, readRows } = open();

    return {
      store,
      other: d1({ db }),
      write: (tx, text) => {
        tx.run(insert(text));
      },
      written: async () => readRows(),
    };
  },
});

describe("an answer of D1 that is lost", () => {
  test("after it was saved: the answer is the one that is saved", async () => {
    const { store, insert, readRows, network } = open();

    const said = await store.once({ key: "a", input: "1" }, async (tx) => {
      tx.run(insert("row"));

      let calls = 0;

      // The batch comes next, and after it the question whether it is there.
      network.loses = () => {
        calls += 1;

        return calls === 1;
      };

      return createAnswer("mine");
    });

    expect(said).toEqual({ status: "again", answer: createAnswer("mine") });
    expect(readRows()).toEqual(["row"]);
  });

  test("before it was saved: it breaks, and the key is free", async () => {
    const { store, insert, readRows } = open();

    const go = (text: string) =>
      store.once({ key: "a", input: "1" }, async (tx) => {
        tx.run(insert(text));

        return createAnswer(text);
      });

    await expect(
      store.once({ key: "a", input: "1" }, async (tx) => {
        tx.run(insert("half"));
        // D1 takes no text this long, so all of it is taken back.
        tx.run(insert("x".repeat(2_000_001)));

        return createAnswer(1);
      }),
    ).rejects.toThrow("too big");

    expect(readRows()).toEqual([]);
    expect(await go("row")).toMatchObject({ status: "done" });
  });

  test("whatever is lost, a key is done once", async () => {
    const { store, insert, readRows, network } = open();

    network.loses = () => Math.random() < 0.2;

    const keys = ["0", "1", "2", "3"];

    const go = (key: string) =>
      store.once({ key, input: "" }, async (tx) => {
        tx.run(insert(key));

        return createAnswer(key);
      });

    for (let turn = 0; turn < 10; turn += 1) {
      // What the network has lost, the next turn asks again.
      await Promise.allSettled([...keys, ...keys].map(go));
    }

    network.loses = () => false;

    expect(await Promise.all(keys.map(go))).toEqual(
      keys.map((key) => ({ status: "again", answer: createAnswer(key) })),
    );
    expect(readRows()).toEqual(keys);
  });
});

test("whoever was slower begins again, and the work is saved once", async () => {
  const { store, insert, readRows } = open();
  let runs = 0;

  const go = () =>
    store.once({ key: "a", input: "1" }, async (tx) => {
      runs += 1;
      tx.run(insert("row"));
      await new Promise((done) => {
        setTimeout(done, 5);
      });

      return createAnswer("mine");
    });

  const all = await Promise.all([go(), go()]);

  expect(all.map(({ status }) => status).sort()).toEqual(["again", "done"]);
  expect(runs).toBe(2);
  expect(readRows()).toEqual(["row"]);
});

test("whoever is slower all the time hears it after 15 seconds, and nothing is saved", async () => {
  const { store, insert, readRows } = open();
  const now = Date.now();
  const clock = vi.spyOn(Date, "now");
  let runs = 0;

  await expect(
    store.once({ key: "a", input: "1" }, async (tx) => {
      runs += 1;

      if (runs === 3) {
        clock.mockReturnValue(now + 16_000);
      }

      tx.run(insert("row"));
      tx.check("select 1 where false");

      return createAnswer("mine");
    }),
  ).rejects.toThrow("somebody else was faster for 15 seconds");

  expect(runs).toBe(3);
  expect(readRows()).toEqual([]);
});

test("work that has missed an await is told so, and adds nothing more", async () => {
  const { store, insert, readRows } = open();
  const had: D1Tx[] = [];

  await store.once({ key: "a", input: "1" }, async (tx) => {
    had.push(tx);

    return createAnswer("mine");
  });

  expect(had).toHaveLength(1);

  for (const tx of had) {
    expect(() => tx.run(insert("late"))).toThrow("this transaction is over");
    expect(() => tx.check("select 1")).toThrow("this transaction is over");
  }

  expect(readRows()).toEqual([]);
});

test("a database that breaks without an error is no reason to begin again", async () => {
  const { db, insert } = open();
  let runs = 0;

  const store = d1({ db: { ...db, batch: () => Promise.reject("gone") } });

  await expect(
    store.once({ key: "a", input: "1" }, async (tx) => {
      runs += 1;
      tx.run(insert("row"));

      return createAnswer("mine");
    }),
  ).rejects.toBe("gone");

  expect(runs).toBe(1);
});

test("limits whose time is over are forgotten, and the others go on", async () => {
  const { store, sqlite } = open();

  sqlite.exec(
    "insert into accord_limits values ('old', unixepoch() * 1000 - 1000, 3)",
  );
  await store.limit({ name: "new", most: 1, long: DAY });
  await store.forget(new Date());

  expect(
    sqlite
      .prepare("select name from accord_limits")
      .all()
      .map(({ name }) => name),
  ).toEqual(["new"]);
});

test("a database that says nothing is told about, and counts nothing", async () => {
  const { db } = open();
  const asked = { name: "x", most: 1, long: DAY };

  const answers: { results: unknown[] }[][] = [
    [],
    [{ results: [] }, { results: [{}] }],
    [{ results: [] }, { results: [{ until: "soon" }] }],
  ];

  for (const answer of answers) {
    const store = d1({ db: { ...db, batch: async () => answer } });

    await expect(store.limit(asked)).rejects.toThrow("Accord: D1 has given");
  }

  expect(
    await d1({ db: { ...db, batch: async () => [] } }).forget(new Date()),
  ).toBe(0);
});
