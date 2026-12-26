import { expectSame } from "src/testing/store/expectSame";
import type { StoreLaw } from "src/testing/store/StoreLaw";
import { takeTurns } from "src/testing/store/takeTurns";
import { wait } from "src/testing/store/wait";

const DAY = 86_400_000;

/** Short enough to wait for, and long enough for a slow machine. */
const SHORT = 1_000;

const findSlot = () => Math.floor(Date.now() / SHORT);

const waitForNext = async () => {
  const slot = findSlot();

  while (findSlot() === slot) {
    await wait(5);
  }

  // The clock of the store may be a little behind.
  await wait(20);
};

export const limitLaws: StoreLaw[] = [
  {
    says: "a limit lets in so many, also at the same moment and over two servers, and says until when",
    check: async ({ store, other }) => {
      const pick = takeTurns(store, other);

      const all = await Promise.all(
        Array.from({ length: 20 }, (_, at) =>
          pick(at).limit({ name: "ada", most: 7, long: DAY }),
        ),
      );

      const refused = all.flatMap((until) => until ?? []);

      expectSame(refused.length, 13, "How many were refused");

      for (const until of refused) {
        expectSame(until % DAY, 0, "The end of a day");

        if (until <= Date.now() || until > Date.now() + DAY + 1_000) {
          throw new Error(`The end is not today: ${until}`);
        }
      }

      expectSame(
        await store.limit({ name: "bob", most: 7, long: DAY }),
        null,
        "Somebody else",
      );
    },
  },
  {
    says: "a new time begins with nothing spent",
    check: async ({ store }) => {
      const go = () => store.limit({ name: "x", most: 2, long: SHORT });

      /** Whether the third one is refused. A machine that stands still for a moment asks it too late, and that says nothing about the store. */
      const isRefused = async (): Promise<boolean> => {
        await waitForNext();

        const slot = findSlot();

        await go();
        await go();

        if ((await go()) !== null) {
          return true;
        }

        return findSlot() !== slot && isRefused();
      };

      if (!(await isRefused())) {
        throw new Error("The third one came in, and two are allowed.");
      }

      await waitForNext();

      expectSame([await go(), await go()], [null, null], "The next time");
    },
  },
  {
    says: "what was refused is not counted",
    check: async ({ store }) => {
      const go = (most: number) => store.limit({ name: "x", most, long: DAY });

      await go(1);
      await go(1);
      await go(1);

      expectSame(await go(2), null, "One more when there is more room");
    },
  },
];
