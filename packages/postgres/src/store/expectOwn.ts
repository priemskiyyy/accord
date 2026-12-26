import { EndedByWork } from "src/store/EndedByWork";
import type { Driver } from "src/types/Driver";

/** Whether work that has refused can still be taken back. */
export const expectOwn = async <Tx>(
  driver: Driver<Tx>,
  transaction: Tx,
  own: string,
) => {
  const rows = await driver
    .query("select txid_current()::text as own", [], transaction)
    .catch(() => {
      // A question of the work has failed before, and PostgreSQL answers nothing any more until all of it is taken back.
      return [{ own }];
    });

  if (rows[0]?.["own"] !== own) {
    throw new EndedByWork();
  }
};
