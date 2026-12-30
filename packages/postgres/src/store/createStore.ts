import { isDone, readKept } from "@priemskiyyy/accord/server";
import type { Kept, Store } from "@priemskiyyy/accord/server";
import { parseDuration } from "@priemskiyyy/accord/tools";
import { claimKey } from "src/store/claimKey";
import { countOne } from "src/store/countOne";
import { expectOwn } from "src/store/expectOwn";
import { forgetOld } from "src/store/forgetOld";
import { readAtOnce } from "src/store/readAtOnce";
import { runLocked } from "src/store/runLocked";
import { saveAnswer } from "src/store/saveAnswer";
import { shareGate } from "src/store/shareGate";
import { TakenBack } from "src/store/TakenBack";
import type { Driver } from "src/types/Driver";
import type { StoreOptions } from "src/types/StoreOptions";

/** What a transaction came to. With `isTakenBack` it saves nothing on purpose. */
type End = { kept: Kept; isTakenBack: boolean };

/** The store over any client. `connections` is how many its pool has. */
export const createStore = <Tx extends object>(
  driver: Driver<Tx>,
  { client, connections }: { client: object; connections: number | undefined },
  { patience = "5s", atOnce }: StoreOptions,
): Store<Tx> => {
  const long = parseDuration(patience);

  if (long === null) {
    throw new Error(
      `Accord: "${patience}" is no patience. Write it like "5s", at most 24 days.`,
    );
  }

  const enter = shareGate(client, readAtOnce(atOnce, connections));

  return {
    once: ({ key, input }, work) =>
      enter(async () => {
        const state: { end: End | null } = { end: null };

        const save = runLocked(driver, async (transaction, doWork) => {
          const claimed = await claimKey(driver, transaction, {
            key,
            input,
            patience: long,
          });

          if (claimed.status !== "mine") {
            state.end = { kept: claimed, isTakenBack: true };

            throw new TakenBack();
          }

          const { own } = claimed;
          const answer = await doWork(transaction, work);
          const kept: Kept = { status: "done", answer };

          if (!isDone(answer)) {
            await expectOwn(driver, transaction, own);
            state.end = { kept, isTakenBack: true };

            throw new TakenBack();
          }

          await saveAnswer(driver, transaction, { key, own, answer });
          state.end = { kept, isTakenBack: false };
        });

        try {
          await save;
        } catch (error) {
          const { end } = state;

          if (end === null) {
            throw error;
          }

          if (end.isTakenBack) {
            return end.kept;
          }

          // It broke while it was saved, and the connection may have been lost after that. The key says what is true.
          const [had] = await driver.query(
            "select input, answer from accord_once where key = $1",
            [key],
            null,
          );

          if (had === undefined) {
            throw error;
          }

          return readKept(had, input);
        }

        if (state.end === null) {
          throw new Error("Accord: the driver has saved without its work.");
        }

        return state.end.kept;
      }),
    limit: (asked) => countOne(driver, asked),
    forget: (before) => forgetOld(driver, before),
  };
};
