import { createOk } from "src/testing/store/createOk";
import { expectSame } from "src/testing/store/expectSame";
import type { StoreLaw } from "src/testing/store/StoreLaw";

const MINUTE = 60_000;
const DAY = 86_400_000;

export const forgetLaws: StoreLaw[] = [
  {
    says: "old answers are forgotten, and only they",
    check: async ({ store }) => {
      const go = (input: string) =>
        store.once({ key: "a", input }, async () => createOk(1));

      await go("1");

      expectSame(
        await store.forget(new Date(Date.now() - MINUTE)),
        0,
        "How many are older than a minute",
      );

      expectSame((await go("1")).status, "again", "The kept one");

      expectSame(
        await store.forget(new Date(Date.now() + MINUTE)),
        1,
        "How many there are",
      );

      expectSame((await go("2")).status, "done", "The key afterwards");
    },
  },
  {
    says: "a limit that is full stays full, however much is forgotten",
    check: async ({ store }) => {
      const go = () => store.limit({ name: "x", most: 1, long: DAY });

      await go();
      await store.forget(new Date(Date.now() + 2 * DAY));

      if ((await go()) === null) {
        throw new Error("The second one came in, and one is allowed.");
      }
    },
  },
];
