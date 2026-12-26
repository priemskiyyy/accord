import type { Kept } from "@priemskiyyy/accord/server";
import { EndedByWork } from "src/store/EndedByWork";
import type { Driver } from "src/types/Driver";

/** Writes the answer beside its key, in the transaction `own` that has taken it. */
export const saveAnswer = async <Tx>(
  driver: Driver<Tx>,
  transaction: Tx,
  {
    key,
    own,
    answer,
  }: {
    key: string;
    own: string;
    answer: Extract<Kept, { answer: unknown }>["answer"];
  },
) => {
  const saved = await driver.query(
    "update accord_once set answer = $2 where key = $1 and txid_current()::text = $3 returning key",
    [key, JSON.stringify(answer), own],
    transaction,
  );

  if (saved.length === 0) {
    throw new EndedByWork();
  }
};
