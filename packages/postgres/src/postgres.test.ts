import postgresjs from "postgres";
import older from "postgres-3";
import { postgres } from "src/postgres";
import { createAnswer } from "src/testing/createAnswer.fixture";
import { openDatabase } from "src/testing/openDatabase.fixture";
import { testDriver } from "src/testing/testDriver.fixture";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

describe("postgres.js", () => {
  const url = openDatabase("postgresjs");

  testDriver({
    runner: { test, beforeAll, afterAll },
    connect: async (max = 20) => {
      const sql = postgresjs(await url, { max, onnotice: () => {} });

      return {
        open: (options) => postgres({ sql, ...options }),
        ask: async (text) => sql.unsafe<object[]>(text),
        askIn: (tx, text) => tx.unsafe(text),
        begin: (tx, text) => {
          const asked = tx`insert into rows (text) values (${text})`;

          return () => asked;
        },
        close: () => sql.end(),
      };
    },
  });
});

// It does not refuse a question that comes too late, as the newer one does.
test("a part of the work that nobody has waited for saves nothing", async () => {
  const sql = postgresjs(await openDatabase("postgresjs_parts"), { max: 2 });
  const parts: Promise<unknown>[] = [];

  await expect(
    postgres({ sql }).once({ key: "a", input: "" }, async (tx) => {
      await tx`insert into rows (text) values ('order')`;
      parts.push(
        tx.savepoint(async (inner) => {
          await inner`select pg_sleep(0.05)`;
          await inner`insert into rows (text) values ('invoice')`;
        }),
      );

      return createAnswer(1);
    }),
  ).rejects.toThrow("a part of this transaction was still at work");

  await expect(Promise.all(parts)).rejects.toThrow("This transaction is over");
  expect(await sql`select * from rows`).toHaveLength(0);
  expect(await sql`select * from accord_once`).toHaveLength(0);
  await sql.end();
});

describe("postgres.js 3", () => {
  const url = openDatabase("postgresjs_3");

  testDriver({
    runner: { test, beforeAll, afterAll },
    connect: async (max = 20) => {
      const sql = older(await url, { max, onnotice: () => {} });

      return {
        open: (options) => postgres({ sql, ...options }),
        ask: async (text) => sql.unsafe<object[]>(text),
        askIn: (tx, text) => tx.unsafe(text),
        begin: (tx, text) => {
          const ask = tx.unsafe.bind(tx);

          return () => ask(`insert into rows (text) values ('${text}')`);
        },
        // After a lost connection it would wait for ever, with or without Accord.
        close: () => sql.end({ timeout: 1 }),
      };
    },
  });
});
