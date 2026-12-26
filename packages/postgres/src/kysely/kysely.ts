import type { Kysely, Transaction } from "kysely";
import { CompiledQuery } from "kysely";
import { createStore } from "src/store/createStore";
import type { StoreOptions } from "src/types/StoreOptions";

/**
 * Keeps the answers of `once` and the counts of `limit` with your Kysely. `tx` is the one of `db.transaction().execute`.
 *
 * A Kysely does not say how many connections it has, so `atOnce` has to: one less than there are.
 *
 * @example
 * ```ts
 * const store = kysely({ db: new Kysely<Database>({ dialect }), atOnce: 9 });
 * ```
 */
export const kysely = <Database>({
  db,
  ...options
}: { db: Kysely<Database>; atOnce: number } & StoreOptions) =>
  createStore<Transaction<Database>>(
    {
      query: async (text, values, transaction) => {
        // A plugin of the app may give the columns other names, or read a text as JSON.
        const { rows } = await (transaction ?? db)
          .withoutPlugins()
          .executeQuery<object>(CompiledQuery.raw(text, values));

        return rows.map((row) => ({ ...row }));
      },
      transaction: (run) => db.transaction().execute(run),
    },
    { client: db, connections: undefined },
    options,
  );
