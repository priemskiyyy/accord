import { isDone, readKept } from "@priemskiyyy/accord/server";
import type { Kept, Store } from "@priemskiyyy/accord/server";
import { CLOCK } from "src/store/CLOCK";
import { connect } from "src/store/connect";
import { createCounter } from "src/store/createCounter";
import { TakenBack } from "src/store/TakenBack";
import { transaction } from "src/store/transaction";
import type { D1 } from "src/types/D1";
import type { D1Tx } from "src/types/D1Tx";

/**
 * Keeps the answers of `once` and the counts of `limit` in your D1.
 *
 * D1 has no transaction that waits, only a batch. So `tx` collects what the work writes, and all of it is saved at the end together with the answer. When the same request was faster, the work begins again and finds the answer. So it may run twice, and is saved once: do nothing in it that must not happen twice.
 *
 * @example
 * ```ts
 * const store = d1({ db: env.DB });
 *
 * const guards: Guards<Api> = {
 *   ...keep({ store, who: ({ user }) => user.id }),
 * };
 * ```
 */
export const d1 = ({ db }: { db: D1 }): Store<D1Tx> => {
  const { ask, write } = connect(db);

  const read = async (key: string) => {
    const [had] = await ask(
      "select input, answer from accord_once where key = ?1",
      [key],
    );

    return had;
  };

  return {
    once: async ({ key, input }, work) => {
      try {
        return await transaction(db, async (tx): Promise<Kept> => {
          const had = await read(key);

          if (had !== undefined) {
            return readKept(had, input);
          }

          tx.check(
            "select 1 where not exists (select 1 from accord_once where key = ?1)",
            [key],
          );

          const answer = await work(tx);

          if (!isDone(answer)) {
            throw new TakenBack({ status: "done", answer });
          }

          tx.run(
            write(
              `insert into accord_once (key, input, answer, at) values (?1, ?2, ?3, ${CLOCK})`,
              [key, input, JSON.stringify(answer)],
            ),
          );

          return { status: "done", answer };
        });
      } catch (error) {
        // Maybe only the answer of D1 was lost on its way. Or the same request was faster, and the work has stumbled over what that one has saved. The key says what is true.
        const had = await read(key);

        if (had !== undefined) {
          return readKept(had, input);
        }

        if (error instanceof TakenBack) {
          return error.kept;
        }

        throw error;
      }
    },
    limit: createCounter(db),
    forget: async (before) => {
      const [, gone] = await db.batch([
        db.prepare(`delete from accord_limits where until <= ${CLOCK}`),
        db
          .prepare("delete from accord_once where at < ?1 returning 1")
          .bind(before.getTime()),
      ]);

      return gone?.results.length ?? 0;
    },
  };
};
