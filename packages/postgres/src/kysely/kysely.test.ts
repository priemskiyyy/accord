import {
  CamelCasePlugin,
  CompiledQuery,
  Kysely,
  PostgresDialect,
} from "kysely";
import { Pool } from "pg";
import { kysely } from "src/kysely/kysely";
import { openDatabase } from "src/testing/openDatabase.fixture";
import { testDriver } from "src/testing/testDriver.fixture";
import { afterAll, beforeAll, test } from "vitest";

const url = openDatabase("kysely");

testDriver({
  runner: { test, beforeAll, afterAll },
  connect: async (max = 20) => {
    const pool = new Pool({ connectionString: await url, max });

    // Nobody can do this but the app, as the README says.
    pool.on("connect", (client) =>
      client.on("error", () => {
        // A test ends a connection on purpose.
      }),
    );

    const db = new Kysely<{ rows: { text: string } }>({
      dialect: new PostgresDialect({ pool }),
      // It would give the columns of Accord other names.
      plugins: [new CamelCasePlugin()],
    });

    return {
      open: (options) => kysely({ db, atOnce: max - 1, ...options }),
      ask: async (text) => (await pool.query<object>(text)).rows,
      askIn: (tx, text) => tx.executeQuery(CompiledQuery.raw(text)),
      begin: (tx, text) => {
        const insert = tx.insertInto("rows");

        return () => insert.values({ text }).execute();
      },
      close: () => db.destroy(),
    };
  },
});
