import type { PgAsk } from "src/types/PgAsk";

/** Takes a transaction back, and says whether the connection can be used again. */
export const takeBack = async (client: PgAsk) => {
  try {
    await client.query("rollback", []);

    return true;
  } catch {
    // The connection is gone, and what was in it with it.
    return false;
  }
};
