import assert from "node:assert/strict";
import { sql as raw } from "drizzle-orm";
import { drizzle as overPg } from "drizzle-orm/node-postgres";
import { pgTable, text as textColumn } from "drizzle-orm/pg-core";
import { drizzle as overPostgresjs } from "drizzle-orm/postgres-js";
import { Pool } from "pg";
import type { Sql } from "postgres";
import postgresjs from "postgres";
import older from "postgres-3";
import { drizzle } from "src/drizzle/drizzle";
import { openDatabase } from "src/testing/openDatabase.fixture";
import { testDriver } from "src/testing/testDriver.fixture";
import { afterAll, beforeAll, describe, test } from "vitest";

const rows = pgTable("rows", { text: textColumn().notNull() });

describe("over pg", () => {
  const url = openDatabase("drizzle_pg");

  testDriver({
    runner: { test, beforeAll, afterAll },
    connect: async (max = 20) => {
      const pool = new Pool({ connectionString: await url, max });

      const db = overPg({ client: pool });

      return {
        open: (options) => drizzle({ db, ...options }),
        ask: async (text) => (await pool.query<object>(text)).rows,
        askIn: (tx, text) => tx.execute(raw.raw(text)),
        begin: (tx, text) => {
          const insert = tx.insert(rows);

          return () => insert.values({ text });
        },
        close: () => pool.end(),
      };
    },
  });
});

describe("over postgres.js", () => {
  const url = openDatabase("drizzle_postgresjs");

  testDriver({
    runner: { test, beforeAll, afterAll },
    connect: async (max = 20) => {
      const sql = postgresjs(await url, { max, onnotice: () => {} });
      const db = overPostgresjs({ client: sql });

      return {
        open: (options) => drizzle({ db, ...options }),
        ask: async (text) => sql.unsafe<object[]>(text),
        askIn: (tx, text) => tx.execute(raw.raw(text)),
        begin: (tx, text) => {
          const insert = tx.insert(rows);

          return () => insert.values({ text });
        },
        close: () => sql.end(),
      };
    },
  });
});

const isNewer = (client: unknown): client is Sql =>
  typeof client === "function";

/** Drizzle knows only the types of the client that it was installed with. */
const toNewer = (client: unknown) => {
  assert(isNewer(client));

  return client;
};

describe("over postgres.js 3", () => {
  const url = openDatabase("drizzle_postgresjs_3");

  testDriver({
    runner: { test, beforeAll, afterAll },
    connect: async (max = 20) => {
      const sql = older(await url, { max, onnotice: () => {} });
      const db = overPostgresjs({ client: toNewer(sql) });

      return {
        open: (options) => drizzle({ db, ...options }),
        ask: async (text) => sql.unsafe<object[]>(text),
        askIn: (tx, text) => tx.execute(raw.raw(text)),
        begin: (tx, text) => {
          const insert = tx.insert(rows);

          return () => insert.values({ text });
        },
        // After a lost connection it would wait for ever, with or without Accord.
        close: () => sql.end({ timeout: 1 }),
      };
    },
  });
});
