import { lockTransaction } from "src/store/lockTransaction";
import { TakenBack } from "src/store/TakenBack";
import type { Driver } from "src/types/Driver";

/** Lets this work use a transaction, and nobody any more when the work has answered. */
type DoWork<Tx> = <Value>(
  own: Tx,
  work: (transaction: Tx) => Promise<Value>,
) => Promise<Value>;

const wait = () =>
  new Promise<void>((done) => {
    setTimeout(done);
  });

/** Nobody waits for it, so it costs nothing. */
const beSilent = () => new Promise<never>(() => {});

/**
 * Runs something in a transaction, and lets no work use it any more when either of them is over.
 *
 * A client that loses its connection gives the transaction up while the work still goes on. Later it has another connection in that place, and postgres.js 3 would ask that one, or end the process. When the work is done, it would even say `commit` there. So it never hears of that work again.
 */
export const runLocked = async <Tx extends object>(
  driver: Driver<Tx>,
  run: (own: Tx, doWork: DoWork<Tx>) => Promise<void>,
) => {
  const state = { isGivenUp: false };
  const locks: (() => void)[] = [];

  const doWork: DoWork<Tx> = async (own, work) => {
    const { transaction, lock, assertWhole } = lockTransaction(own);

    locks.push(lock);

    try {
      const value = await work(transaction);

      assertWhole();

      return value;
    } finally {
      lock();

      if (state.isGivenUp) {
        await beSilent();
      }
    }
  };

  const runUntilGivenUp = async (own: Tx) => {
    try {
      await run(own, doWork);
    } catch (error) {
      if (!(error instanceof TakenBack)) {
        // The question hears that the connection is lost, and only then the transaction does.
        await wait();
      }

      if (state.isGivenUp) {
        await beSilent();
      }

      throw error;
    }
  };

  try {
    await driver.transaction(runUntilGivenUp);
  } finally {
    state.isGivenUp = true;

    for (const lock of locks) {
      lock();
    }
  }
};
