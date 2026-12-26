import type { Answer } from "src/contract/types/Answer";
import { createOk } from "src/testing/store/createOk";
import { expectHeard } from "src/testing/store/expectHeard";
import { expectSame } from "src/testing/store/expectSame";
import type { StoreLaw } from "src/testing/store/StoreLaw";
import { takeTurns } from "src/testing/store/takeTurns";
import { wait } from "src/testing/store/wait";
import { waitFor } from "src/testing/store/waitFor";

const REFUSAL: Answer = { http: 409, body: { status: "full" } };

const TEXT = "ü \"'\\ \n \u{1F44B} ${x} $1 ?";

/** What work does that finds what the same request has saved a moment ago. */
const STUMBLES: (() => Answer)[] = [
  () => REFUSAL,
  () => {
    throw new Error("the work broke");
  },
];

const ignoreBreak = (error: unknown): { status: "broke" } => {
  if (!(error instanceof Error) || error.message !== "the work broke") {
    throw error;
  }

  return { status: "broke" };
};

export const onceLaws: StoreLaw[] = [
  {
    says: "the first is done, and the second hears the same",
    check: async ({ store, write, written }) => {
      let runs = 0;

      const go = () =>
        store.once({ key: "a", input: "1" }, async (tx) => {
          runs += 1;
          await write(tx, "row");

          return createOk({ runs, text: TEXT, nothing: null, list: [1.5] });
        });

      const answer = createOk({
        runs: 1,
        text: TEXT,
        nothing: null,
        list: [1.5],
      });

      expectSame(await go(), { status: "done", answer }, "The first");
      expectSame(await go(), { status: "again", answer }, "The second");
      expectSame(await written(), ["row"], "What is saved");
    },
  },
  {
    says: "the same key with another input is refused",
    check: async ({ store }) => {
      await store.once({ key: "a", input: "1" }, async () => createOk(1));

      expectSame(
        await store.once({ key: "a", input: "2" }, async () => createOk(2)),
        { status: "keyReused" },
        "The other input",
      );
    },
  },
  {
    says: "a refusal is heard, and the key is free again",
    check: async ({ store }) => {
      expectSame(
        await store.once({ key: "a", input: "1" }, async () => REFUSAL),
        { status: "done", answer: REFUSAL },
        "The refusal",
      );

      expectSame(
        await store.once({ key: "a", input: "2" }, async () => createOk(1)),
        { status: "done", answer: createOk(1) },
        "The next one",
      );
    },
  },
  {
    says: "a refusal keeps nothing of the work",
    rollsBack: true,
    check: async ({ store, write, written }) => {
      await store.once({ key: "a", input: "1" }, async (tx) => {
        await write(tx, "half");

        return REFUSAL;
      });

      expectSame(await written(), [], "What is saved");
    },
  },
  {
    says: "work that breaks says so, and the key is free again",
    check: async ({ store }) => {
      const broken = await store
        .once({ key: "a", input: "1" }, async () => {
          throw new Error("the work broke");
        })
        .catch(ignoreBreak);

      expectSame(broken, { status: "broke" }, "The broken one");

      expectSame(
        await store.once({ key: "a", input: "1" }, async () => createOk(1)),
        { status: "done", answer: createOk(1) },
        "The next one",
      );
    },
  },
  {
    says: "work that breaks keeps nothing",
    rollsBack: true,
    check: async ({ store, write, written }) => {
      await store
        .once({ key: "a", input: "1" }, async (tx) => {
          await write(tx, "half");

          throw new Error("the work broke");
        })
        .catch(ignoreBreak);

      expectSame(await written(), [], "What is saved");
    },
  },
  {
    says: "work that goes on after its answer writes nothing any more, and hears so",
    rollsBack: true,
    check: async ({ store, write, written }) => {
      for (const answer of [REFUSAL, createOk(1)]) {
        const late: Promise<string>[] = [];

        // `within` answers when the time is over, and does not stop the work.
        await store.once(
          { key: answer.body.status, input: "1" },
          async (tx) => {
            late.push(
              wait(60)
                .then(() => write(tx, "late"))
                .then(
                  () => "nothing",
                  () => "an error",
                ),
            );

            return answer;
          },
        );

        // Somebody else may have the same connection by then.
        await Promise.all(
          ["b", "c", "d"].map((key) =>
            store.once({ key, input: "1" }, async () => {
              await wait(90);

              return createOk(key);
            }),
          ),
        );

        const [heard] = await Promise.all(late);

        expectSame(
          heard,
          "an error",
          "What the work hears that writes too late",
        );
        expectSame(await written(), [], "What is saved");
      }
    },
  },
  {
    says: "twelve at the same moment are one, also when they reach two servers",
    check: async ({ store, other, write, written }) => {
      const pick = takeTurns(store, other);

      const all = await Promise.all(
        Array.from({ length: 12 }, (_, at) =>
          pick(at).once({ key: "a", input: "1" }, async (tx) => {
            await wait(5);
            await write(tx, "row");

            return createOk("mine");
          }),
        ),
      );

      expectSame(await written(), ["row"], "What is saved");

      expectSame(
        all.filter(({ status }) => status === "done").length,
        1,
        "How many were done",
      );

      for (const one of all) {
        expectHeard(one, createOk("mine"));
      }
    },
  },
  {
    says: "work that stumbles over its own twin hears what the twin has saved",
    check: async ({ store, write, written }) => {
      for (const [at, stumble] of STUMBLES.entries()) {
        const row = `row ${at}`;
        let runs = 0;

        const go = () =>
          store.once({ key: row, input: "1" }, async (tx) => {
            runs += 1;

            if (runs === 1) {
              await waitFor(() => runs === 2);
              await write(tx, row);

              return createOk(row);
            }

            // Only a store that lets the same work run twice comes here.
            await waitFor(async () => (await written()).includes(row));

            return stumble();
          });

        const all = await Promise.all(
          [go(), go()].map((one) => one.catch(ignoreBreak)),
        );

        for (const one of all) {
          expectHeard(one, createOk(row));
        }

        expectSame(
          (await written()).filter((text) => text === row),
          [row],
          "What is saved",
        );
      }
    },
  },
  {
    says: "different keys do not get in each other's way",
    check: async ({ store, write, written }) => {
      const names = ["0", "1", "2", "3", "4", "5"];

      await Promise.all(
        names.map((name) =>
          store.once({ key: name, input: "" }, async (tx) => {
            await write(tx, name);

            return createOk(name);
          }),
        ),
      );

      expectSame([...(await written())].sort(), names, "What is saved");
    },
  },
  {
    says: "whatever happens at the same moment, a key is done once",
    rollsBack: true,
    check: async ({ store, write, written }) => {
      const KEYS = 8;
      const TIMES = 6;

      // Each key is asked for several times. Some refuse, some break, and the last one of each is good.
      const said = await Promise.all(
        Array.from({ length: KEYS * TIMES }, async (_, at) => {
          const key = `${at % KEYS}`;
          const turn = Math.floor(at / KEYS);

          await wait((at * 7) % 11);

          const { status } = await store
            .once({ key, input: "same" }, async (tx) => {
              await write(tx, key);
              await wait((at * 5) % 7);

              if (turn % 3 === 0) {
                return REFUSAL;
              }

              if (turn % 3 === 1) {
                throw new Error("the work broke");
              }

              return createOk(key);
            })
            .catch(ignoreBreak);

          return { key, status, isGood: turn % 3 === 2 };
        }),
      );

      const rows = await written();

      for (const key of new Set(said.map((one) => one.key))) {
        const own = said.filter((one) => one.key === key);

        const done = own.filter(
          ({ status, isGood }) => status === "done" && isGood,
        );

        expectSame(
          rows.filter((row) => row === key).length,
          Math.min(1, done.length),
          `How often "${key}" is saved`,
        );
      }
    },
  },
];
