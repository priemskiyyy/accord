import type { D1 } from "src/types/D1";
import type { D1Options } from "src/types/D1Options";
import type { D1Statement } from "src/types/D1Statement";
import type { D1Tx } from "src/types/D1Tx";

const FASTER = "somebody_was_faster";

const wait = (long: number) =>
  new Promise<void>((done) => {
    setTimeout(done, long);
  });

const readText = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return "";
  }

  return `${error.message} ${readText(error.cause)}`;
};

/** Breaks the batch when this question finds no row. SQLite has no `raise` outside of a trigger, but it says which path was wrong. The path comes from a row, so nothing works it out before the question. */
const toGuard = (question: string) =>
  `select json_extract('{}', path.value) from json_each('["${FASTER}"]') as path where not exists (${question})`;

const collect = (db: D1) => {
  const checks: D1Statement[] = [];
  const writes: D1Statement[] = [];
  const state = { isOver: false };

  const assertOpen = () => {
    if (state.isOver) {
      throw new Error(
        "This transaction is over. Did something in it miss an `await`?",
      );
    }
  };

  const tx: D1Tx = {
    run: (...all) => {
      assertOpen();

      for (const one of all) {
        if ("toSQL" in one) {
          const { sql, params } = one.toSQL();

          writes.push(db.prepare(sql).bind(...params));
        } else {
          writes.push(one);
        }
      }
    },
    check: (question, values = []) => {
      assertOpen();

      const { sql, params } =
        typeof question === "string"
          ? { sql: question, params: values }
          : question.toSQL();

      checks.push(db.prepare(toGuard(sql)).bind(...params));
    },
    // Accord asks for nothing here, so nothing is kept.
    memo: (_, make) => {
      assertOpen();

      return make();
    },
  };

  return {
    tx,
    checks,
    writes,
    end: () => {
      state.isOver = true;
    },
  };
};

/**
 * Your rows, your jobs and your balances, saved together or not at all.
 *
 * D1 has no transaction that waits for you, only a batch. So this one collects writes and sends them at the end. If somebody else changed what a library has read for it, nothing is saved and `run` is called again from its beginning: do nothing in it that must not happen twice.
 */
export const transaction = async <Value>(
  db: D1,
  run: (tx: D1Tx) => Promise<Value>,
  { patience = 15_000 }: D1Options = {},
): Promise<Value> => {
  const until = Date.now() + patience;

  for (let turn = 0; ; turn += 1) {
    const { tx, checks, writes, end } = collect(db);
    const value = await run(tx).finally(end);

    if (writes.length === 0) {
      return value;
    }

    try {
      await db.batch([...checks, ...writes]);

      return value;
    } catch (error) {
      if (!readText(error).includes(FASTER)) {
        throw error;
      }

      if (Date.now() > until) {
        throw new Error(
          `Somebody else was faster for ${patience / 1_000} seconds. Do many change the same thing at once?`,
          { cause: error },
        );
      }
    }

    await wait(Math.random() * Math.min(200, 2 ** Math.min(turn, 8)));
  }
};
