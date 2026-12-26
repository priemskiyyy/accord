import { createRefusal } from "src/store/createRefusal";

/** What opens a transaction inside of this one, and gives it to a function. */
const OPENERS = new Set<PropertyKey>(["savepoint", "transaction", "begin"]);

const OVER =
  "This transaction is over, so nothing can be read or written in it any more.";

/** A promise that only ever fails, when somebody rings. */
const createAlarm = () => {
  const bell = new AbortController();

  const heard = new Promise<never>((_, fail) => {
    bell.signal.addEventListener("abort", () => {
      fail(new Error(OVER));
    });
  });

  return {
    heard,
    ring: () => {
      bell.abort();
    },
  };
};

/**
 * The same transaction, and a way to lock it. After that nobody can ask it anything, nor the ones that were opened inside of it.
 *
 * The work behind `within` goes on when its time is over, and does not know that nobody waits for it. With pg and postgres.js 3 it could still write then, into whatever somebody else saves on this connection by now.
 */
export const lockTransaction = <Transaction extends object>(
  transaction: Transaction,
) => {
  const state = { isOver: false, isRolledBack: false, partsAtWork: 0 };
  const refusal = createRefusal(OVER);

  const guard = <Guarded extends object>(guarded: Guarded): Guarded =>
    new Proxy(guarded, {
      get: (target, name): unknown => {
        if (state.isOver) {
          return Reflect.get(refusal, name);
        }

        const value: unknown = Reflect.get(target, name);

        if (typeof value !== "function") {
          return value;
        }

        // A method runs on the transaction itself, because one with private fields refuses anything else.
        return new Proxy(value, {
          apply: (method, _: unknown, values: unknown[]): unknown => {
            if (state.isOver) {
              return refusal;
            }

            if (name === "release") {
              throw new Error(
                "Accord: The store gives this connection back by itself. Take `release` out.",
              );
            }

            if (OPENERS.has(name)) {
              return open((guardWork): unknown =>
                Reflect.apply(method, target, values.map(guardWork)),
              );
            }

            if (name === "rollback" && Object.is(target, transaction)) {
              state.isRolledBack = true;
            }

            return Reflect.apply(method, target, values);
          },
        });
      },
      // The one of postgres.js is a function.
      apply: (target, self: unknown, values: unknown[]): unknown => {
        if (state.isOver || typeof target !== "function") {
          return refusal;
        }

        return Reflect.apply(target, self, values);
      },
    });

  /** Opens a transaction inside of this one. When its work ends too late, whoever opened it hears so, and the client hears nothing: it would say `rollback to` on a connection that belongs to somebody else by then. */
  const open = (begin: (guardWork: (work: unknown) => unknown) => unknown) => {
    const late = createAlarm();

    const guardWork = (work: unknown) => {
      if (typeof work !== "function") {
        return work;
      }

      state.partsAtWork += 1;

      return async (inner: object): Promise<unknown> => {
        try {
          const answer: unknown = Reflect.apply(work, undefined, [
            guard(inner),
          ]);

          // With postgres.js it may be a list of queries.
          return await (Array.isArray(answer) ? Promise.all(answer) : answer);
        } finally {
          state.partsAtWork -= 1;

          if (state.isOver) {
            late.ring();
            await new Promise(() => {});
          }
        }
      };
    };

    const opened = Promise.race([begin(guardWork), late.heard]);

    // Its transaction has failed, and said why. When nobody waits for this part any more, its error would end the process.
    late.heard.catch(() => Promise.allSettled([opened]));

    return opened;
  };

  /** In both cases the client says that all is well, and the answer would be saved without its rows. */
  const assertWhole = () => {
    if (state.isRolledBack) {
      throw new Error(
        "Nothing was saved, because somebody called `rollback`. Throw an error instead, and nothing is saved either.",
      );
    }

    if (state.partsAtWork > 0) {
      throw new Error(
        "Nothing was saved, because a part of this transaction was still at work when it ended. Wait for every part that you open.",
      );
    }
  };

  return {
    transaction: guard(transaction),
    lock: () => {
      state.isOver = true;
    },
    assertWhole,
  };
};
