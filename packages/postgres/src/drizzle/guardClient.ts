import { isObject } from "src/drizzle/isObject";
import { readPath } from "src/drizzle/readPath";
import { lockTransaction } from "src/store/lockTransaction";

/**
 * Lets nobody ask the client below a Drizzle transaction any more when it is over.
 *
 * `tx.insert(rows)` is only the beginning of a question. It asks its client when somebody waits for it, and that may be long after.
 */
export const guardClient = (transaction: unknown) => {
  const session = readPath(transaction, ["session"]);
  const client = readPath(session, ["client"]);

  if (!isObject(session) || !isObject(client)) {
    return () => {};
  }

  const { transaction: guarded, lock } = lockTransaction(client);
  const release = readPath(client, ["release"]);

  if (typeof release !== "function") {
    Reflect.set(session, "client", guarded);

    return lock;
  }

  // Drizzle says `commit` over this client when the work is done, and then it gives it back to the pool of pg.
  const own = new Proxy(guarded, {
    get: (target, name): unknown => {
      if (name !== "release") {
        return Reflect.get(target, name);
      }

      return (...values: unknown[]): unknown => {
        lock();

        return Reflect.apply(release, client, values);
      };
    },
  });

  Reflect.set(session, "client", own);

  return () => {};
};
