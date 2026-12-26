import { readKept } from "@priemskiyyy/accord/server";
import type { Kept } from "@priemskiyyy/accord/server";
import { isInTheWay } from "src/store/isInTheWay";
import type { Driver } from "src/types/Driver";

/** The key belongs to this transaction now, and `own` is how the database names it. */
type Mine = { status: "mine"; own: string };

/** Takes the key for this transaction, or says what became of the one who had it before. Whoever comes second waits here until the first one has saved or given up. */
export const claimKey = async <Tx>(
  driver: Driver<Tx>,
  transaction: Tx,
  { key, input, patience }: { key: string; input: string; patience: number },
): Promise<Kept | Mine> => {
  const setLockTimeout = (time: string) =>
    driver.query(
      "select had, set_config('lock_timeout', $1, true) from (select current_setting('lock_timeout') as had offset 0) as before",
      [time],
      transaction,
    );

  const [before] = await setLockTimeout(`${patience}ms`);
  const own = before?.["had"];

  try {
    const [mine] = await driver.query(
      "insert into accord_once (key, input) values ($1, $2) on conflict (key) do nothing returning txid_current()::text as own",
      [key, input],
      transaction,
    );

    const name = mine?.["own"];

    if (typeof name === "string") {
      // The work may wait for as long as it always does.
      await setLockTimeout(typeof own === "string" ? own : "0");

      return { status: "mine", own: name };
    }
  } catch (error) {
    if (isInTheWay(error)) {
      return { status: "underWay" };
    }

    throw error;
  }

  const [had] = await driver.query(
    "select input, answer from accord_once where key = $1",
    [key],
    transaction,
  );

  return readKept(had, input);
};
