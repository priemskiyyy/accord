import { Pool } from "pg";
import { pg } from "src/pg/pg";
import { createAnswer } from "src/testing/createAnswer.fixture";
import { openDatabase } from "src/testing/openDatabase.fixture";
import { afterAll, expect, test } from "vitest";

const connectionString = await openDatabase("pg_connections");
const pool = new Pool({ connectionString, max: 2 });

afterAll(async () => {
  await pool.end();
});

test("a pool and its connection are listened to once, however many stores there are", async () => {
  const counts = new Set<string>();

  for (let stores = 0; stores < 3; stores += 1) {
    await pg({ pool }).once({ key: `${stores}`, input: "" }, async (tx) => {
      counts.add(
        `${pool.listenerCount("error")}, ${tx.listenerCount("error")}`,
      );

      return createAnswer(1);
    });
  }

  expect(counts.size).toBe(1);
});

test("a refusal costs no connection, and work that breaks does", async () => {
  const store = pg({ pool });
  const behind: Promise<unknown>[] = [];

  await pool.query("select 1");

  const count = pool.totalCount;

  for (let turn = 0; turn < 3; turn += 1) {
    await store.once({ key: "refused", input: "" }, async () => ({
      http: 409,
      body: { status: "full" },
    }));
  }

  expect(pool.totalCount).toBe(count);

  await expect(
    store.once({ key: "broken", input: "" }, async (tx) => {
      // Nobody waits for it, and it must not be written on the next transaction of this connection.
      behind.push(tx.query("insert into rows (text) values ('late')"));

      throw new Error("the work broke");
    }),
  ).rejects.toThrow("the work broke");

  // The connection is closed under it.
  await Promise.allSettled(behind);
  expect(pool.totalCount).toBe(count - 1);

  const { rows } = await pool.query("select text from rows");

  expect(rows).toEqual([]);
});

test("a connection that is lost while a refusal is taken back does not stay taken", async () => {
  const small = new Pool({ connectionString, max: 2 });
  const store = pg({ pool: small });

  for (let turn = 0; turn < 3; turn += 1) {
    const said = await store.once({ key: "lost", input: "" }, async (tx) => {
      await pool.query(
        "select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and state = 'idle in transaction'",
      );
      // The connection is gone, and the app refuses all the same.
      await expect(tx.query("select 1")).rejects.toThrow();

      return { http: 409, body: { status: "full" } };
    });

    expect(said).toMatchObject({ status: "done", answer: { http: 409 } });
  }

  expect(small.totalCount).toBe(0);

  await small.end();
});

test("a connection that breaks while nobody uses it does not end the process", async () => {
  const idle = new Pool({ connectionString, max: 2 });
  const store = pg({ pool: idle });

  const broken = new Promise((done) => {
    idle.on("remove", done);
  });

  await store.forget(new Date(0));
  await pool.query(
    "select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid()",
  );
  await broken;

  // Node throws an "error" that nobody listens to.
  expect(idle.listenerCount("error")).toBe(1);
  expect(await store.forget(new Date(0))).toBe(0);

  await idle.end();
});

test("work that gives the connection back is told, and nobody else gets it", async () => {
  const store = pg({ pool });

  await expect(
    store.once({ key: "released", input: "1" }, async (tx) => {
      try {
        await tx.query("insert into rows (text) values ('a')");
      } finally {
        tx.release();
      }

      return createAnswer(1);
    }),
  ).rejects.toThrow(
    "The store gives this connection back by itself. Take `release` out.",
  );
});
