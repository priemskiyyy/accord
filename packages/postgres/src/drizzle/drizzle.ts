import { closeConnection } from "src/drizzle/closeConnection";
import { guardClient } from "src/drizzle/guardClient";
import { isObject } from "src/drizzle/isObject";
import { readPath } from "src/drizzle/readPath";
import { toDrizzle } from "src/drizzle/toDrizzle";
import { listen } from "src/pg/listen";
import { createStore } from "src/store/createStore";
import { TakenBack } from "src/store/TakenBack";
import type { DrizzleDatabase } from "src/types/DrizzleDatabase";
import type { StoreOptions } from "src/types/StoreOptions";

type DrizzleAsk = Pick<DrizzleDatabase<never>, "execute">;

const readConnections = (db: unknown) => {
  const max = readPath(db, ["$client", "options", "max"]);

  if (typeof max !== "number") {
    return undefined;
  }

  return max;
};

/** The client below it, which another store may use as well. */
const findClient = (db: object) => {
  const client = readPath(db, ["$client"]);

  if (!isObject(client)) {
    return db;
  }

  return client;
};

/**
 * Keeps the answers of `once` and the counts of `limit` with your Drizzle. `tx` is the one of `db.transaction`.
 *
 * @example
 * ```ts
 * const store = drizzle({ db: drizzleOrm({ client: pool }) });
 * ```
 */
export const drizzle = <Tx extends DrizzleAsk>({
  db,
  ...options
}: { db: DrizzleDatabase<Tx> } & StoreOptions) => {
  listen(readPath(db, ["$client"]));

  return createStore<Tx>(
    {
      query: async (text, values, transaction) => {
        const answer = await (transaction ?? db).execute(
          toDrizzle(text, values),
        );

        const rows = Array.isArray(answer) ? answer : answer.rows;

        return rows.map((row) => ({ ...row }));
      },
      transaction: async (run) => {
        const trouble: { error: unknown }[] = [];

        try {
          await db.transaction(async (transaction) => {
            listen(readPath(transaction, ["session", "client"]));

            const lock = guardClient(transaction);

            try {
              await run(transaction);
            } catch (error) {
              trouble.push({ error });

              if (!(error instanceof TakenBack)) {
                closeConnection(transaction);
              }

              throw error;
            } finally {
              lock();
            }
          });
        } catch (error) {
          const [first = { error }] = trouble;

          // Drizzle cannot take back on a closed connection, and that says nothing about what went wrong.
          throw first.error;
        }
      },
    },
    { client: findClient(db), connections: readConnections(db) },
    options,
  );
};
