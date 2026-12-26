import { SQL } from "bun";
import { afterAll, beforeAll, test } from "bun:test";
import { postgres } from "src/postgres";
import { openDatabase } from "src/testing/openDatabase.fixture";
import { testDriver } from "src/testing/testDriver.fixture";

testDriver({
  runner: { test, beforeAll, afterAll },
  connect: async (max = 20) => {
    const sql = new SQL(await openDatabase("bun"), { max });

    return {
      open: (options) => postgres({ sql, ...options }),
      ask: async (text) => Array.from<object>(await sql.unsafe(text)),
      askIn: (tx, text) => tx.unsafe(text),
      begin: (tx, text) => {
        const asked = tx`insert into rows (text) values (${text})`;

        return () => asked;
      },
      close: () => sql.close(),
    };
  },
});
