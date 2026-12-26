import { Pool } from "pg";
import { pg } from "src/pg/pg";
import { openDatabase } from "src/testing/openDatabase.fixture";
import { testDriver } from "src/testing/testDriver.fixture";
import { afterAll, beforeAll, test } from "vitest";

const url = openDatabase("pg");

testDriver({
  runner: { test, beforeAll, afterAll },
  connect: async (max = 20) => {
    const pool = new Pool({ connectionString: await url, max });

    return {
      open: (options) => pg({ pool, ...options }),
      ask: async (text) => (await pool.query<object>(text)).rows,
      askIn: (tx, text) => tx.query(text),
      begin: (tx, text) => {
        const query = tx.query.bind(tx);

        return () => query("insert into rows (text) values ($1)", [text]);
      },
      close: () => pool.end(),
    };
  },
});
