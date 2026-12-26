import { listen } from "src/pg/listen";
import { takeBack } from "src/pg/takeBack";
import { createStore } from "src/store/createStore";
import { TakenBack } from "src/store/TakenBack";
import type { PgAsk } from "src/types/PgAsk";
import type { PgPool } from "src/types/PgPool";
import type { StoreOptions } from "src/types/StoreOptions";

type PgClient = PgAsk & {
  release: (error?: Error | boolean) => void;
};

/**
 * Keeps the answers of `once` and the counts of `limit` with the pool of pg. `tx` is a client that has begun a transaction.
 *
 * @example
 * ```ts
 * const store = pg({ pool: new Pool({ connectionString }) });
 * ```
 */
export const pg = <Client extends PgClient>({
  pool,
  ...options
}: { pool: PgPool<Client> } & StoreOptions) => {
  listen(pool);

  return createStore<Client>(
    {
      query: async (text, values, client) => {
        const { rows } = await (client ?? pool).query(text, values);

        return rows.map((row) => ({ ...row }));
      },
      transaction: async (run) => {
        const client = await pool.connect();

        listen(client);

        try {
          await client.query("begin", []);
          await run(client);
          await client.query("commit", []);
          client.release();
        } catch (error) {
          const isTakenBack =
            error instanceof TakenBack && (await takeBack(client));

          // Whatever else happened closes the connection, and PostgreSQL takes everything back. In the pool, a question that the work has left behind could still write on it, outside of every transaction.
          client.release(!isTakenBack);

          throw error;
        }
      },
    },
    { client: pool, connections: pool.options.max },
    options,
  );
};
