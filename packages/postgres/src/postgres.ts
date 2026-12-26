import type { Store } from "@priemskiyyy/accord/server";
import { createStore } from "src/store/createStore";
import type { Driver } from "src/types/Driver";
import type { SqlClient } from "src/types/SqlClient";
import type { StoreOptions } from "src/types/StoreOptions";

type SqlAsk = Pick<SqlClient<never>, "unsafe">;

/**
 * Keeps the answers of `once` and the counts of `limit` in your PostgreSQL. `sql` is the client of postgres.js or of Bun. `/pg`, `/kysely` and `/drizzle` have a function of their own, and `driver` is for any other client.
 *
 * The work gets the transaction as `tx`. What it writes there is saved together with its answer, or not at all.
 *
 * @example
 * ```ts
 * import postgresjs from "postgres";
 *
 * const store = postgres({ sql: postgresjs(process.env.DATABASE_URL) });
 *
 * const guards: Guards<Api> = {
 *   ...keep({ store, who: ({ user }) => user.id }),
 * };
 * ```
 */
export function postgres<Tx extends object>(
  options: { driver: Driver<Tx>; atOnce: number } & StoreOptions,
): Store<Tx>;

// The last one is the one that TypeScript talks about when a client fits neither.
export function postgres<Tx extends SqlAsk>(
  options: { sql: SqlClient<Tx> } & StoreOptions,
): Store<Tx>;

// Only with `sql` a transaction can ask a question itself, and the overloads say so.
export function postgres<Tx extends SqlAsk>(
  options: ({ sql: SqlClient<Tx> } | { driver: Driver<Tx> }) & StoreOptions,
): Store<Tx> {
  if ("driver" in options) {
    return createStore(
      options.driver,
      { client: options.driver, connections: undefined },
      options,
    );
  }

  const { sql } = options;

  const driver: Driver<Tx> = {
    query: async (text, values, transaction) => {
      const rows = await (transaction ?? sql).unsafe(text, values);

      return Array.from(rows, (row) => ({ ...row }));
    },
    transaction: (run) => sql.begin(run),
  };

  return createStore(
    driver,
    { client: sql, connections: sql.options.max },
    options,
  );
}
