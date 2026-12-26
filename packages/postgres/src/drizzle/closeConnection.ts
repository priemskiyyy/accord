import { readPath } from "src/drizzle/readPath";

/**
 * Closes the connection of a Drizzle transaction when it is one from a pool of `pg`, and PostgreSQL takes everything back.
 *
 * Drizzle would give it back to the pool, and a question that the work has left behind could still write on it, outside of every transaction. The other clients refuse that themselves.
 */
export const closeConnection = (transaction: unknown) => {
  const client = readPath(transaction, ["session", "client"]);
  const end = readPath(client, ["end"]);
  const isFromPool = typeof readPath(client, ["release"]) === "function";

  if (isFromPool && typeof end === "function") {
    Reflect.apply(end, client, []);
  }
};
