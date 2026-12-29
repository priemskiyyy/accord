import type { D1 } from "src/types/D1";
import type { D1Statement } from "src/types/D1Statement";
import type { D1Tx } from "src/types/D1Tx";

const FASTER = "somebody_was_faster";

/** How long it is tried again while others are faster, in milliseconds. */
const PATIENCE = 15_000;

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
        "Accord: this transaction is over. Did something in the work miss an `await`?",
      );
    }
  };

  const tx: D1Tx = {
    run: (...all) => {
      assertOpen();
      writes.push(...all);
    },
    check: (question, values = []) => {
      assertOpen();
      checks.push(db.prepare(toGuard(question)).bind(...values));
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
 * Collects what `run` writes, and saves all of it in one batch at the end, or nothing.
 *
 * D1 has no transaction that waits, so nothing is locked while `run` works. When a `check` finds no row any more, nothing is saved, and `run` is called again from its beginning.
 */
export const transaction = async <Result>(
  db: D1,
  run: (tx: D1Tx) => Promise<Result>,
): Promise<Result> => {
  const until = Date.now() + PATIENCE;

  for (let turn = 0; ; turn += 1) {
    const { tx, checks, writes, end } = collect(db);
    const result = await run(tx).finally(end);

    if (writes.length === 0) {
      return result;
    }

    try {
      await db.batch([...checks, ...writes]);

      return result;
    } catch (error) {
      if (!readText(error).includes(FASTER)) {
        throw error;
      }

      if (Date.now() > until) {
        throw new Error(
          `Accord: somebody else was faster for ${PATIENCE / 1_000} seconds. Do many change the same thing at once?`,
          { cause: error },
        );
      }
    }

    await wait(Math.random() * Math.min(200, 2 ** Math.min(turn, 8)));
  }
};
