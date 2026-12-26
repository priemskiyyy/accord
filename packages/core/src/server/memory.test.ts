import { memory } from "src/server";
import type { Store } from "src/server";
import { testStore } from "src/testing";
import { wait } from "src/testing/store/wait";
import { describe, expect, test } from "vitest";

const createMemory = async () => {
  const rows: string[] = [];

  return {
    store: memory(),
    other: null,
    write: (_: unknown, text: string) => {
      rows.push(text);
    },
    written: async () => [...rows],
  };
};

describe("the memory", () => {
  testStore({ test, create: createMemory, canRollBack: false });
});

test("a limit whose time is over is forgotten, and begins again", async () => {
  const store = memory();
  const go = () => store.limit({ name: "x", most: 1, long: 20 });

  expect(await go()).toBeNull();
  await wait(45);
  expect(await store.forget(new Date())).toBe(0);
  expect(await go()).toBeNull();
});

/** Runs the laws on a store with a mistake in it, and says which laws are against it. */
const findBroken = async (
  bend: (store: Store<null>) => Partial<Store<null>>,
  {
    canRollBack = false,
    other = null,
  }: { canRollBack?: boolean; other?: Store<null> | null } = {},
) => {
  const laws = new Map<string, () => Promise<void>>();
  let closed = 0;

  testStore({
    test: (says, run) => laws.set(says, run),
    create: async () => {
      const { store, ...rest } = await createMemory();

      return {
        ...rest,
        other,
        store: { ...store, ...bend(store) },
        close: () => {
          closed += 1;
        },
      };
    },
    canRollBack,
  });

  const broken: string[] = [];

  for (const [says, run] of laws) {
    await run().catch(() => broken.push(says));
  }

  expect(closed).toBe(laws.size);

  return broken;
};

describe("a store with a mistake is found", () => {
  test.concurrent("a good one is not", async () => {
    expect(await findBroken(() => ({}))).toEqual([]);
  });

  test.concurrent("one that cannot take back what was written", async () => {
    expect(await findBroken(() => ({}), { canRollBack: true })).toEqual([
      "a refusal keeps nothing of the work",
      "work that breaks keeps nothing",
      "work that goes on after its answer writes nothing any more, and hears so",
      "whatever happens at the same moment, a key is done once",
    ]);
  });

  test.concurrent("one that does not look at the input", async () => {
    expect(
      await findBroken((store) => ({
        once: ({ key }, work) => store.once({ key, input: "" }, work),
      })),
    ).toEqual(["the same key with another input is refused"]);
  });

  test.concurrent("one that keeps nothing", async () => {
    const broken = await findBroken(() => ({
      once: async (_, work) => ({ status: "done", answer: await work(null) }),
    }));

    expect(broken).toContain(
      "the first is done, and the second hears the same",
    );
    expect(broken).toContain(
      "twelve at the same moment are one, also when they reach two servers",
    );
  });

  test.concurrent("one that keeps a refusal", async () => {
    expect(
      await findBroken((store) => ({
        once: async (asked, work) => {
          let refusal = { http: 200, body: { status: "none" } };

          const kept = await store.once(asked, async (tx) => {
            refusal = await work(tx);

            return { ...refusal, http: 200 };
          });

          if (kept.status === "done") {
            return { status: "done", answer: refusal };
          }

          return kept;
        },
      })),
    ).toEqual(["a refusal is heard, and the key is free again"]);
  });

  test.concurrent("one that hides what broke", async () => {
    expect(
      await findBroken((store) => ({
        once: (asked, work) =>
          store.once(asked, work).catch(() => ({ status: "underWay" })),
      })),
    ).toEqual(["work that breaks says so, and the key is free again"]);
  });

  test.concurrent("one that loses its connection", async () => {
    const broken = await findBroken(() => ({
      once: async () => {
        throw new Error("the connection is closed");
      },
    }));

    expect(broken).toContain(
      "work that breaks says so, and the key is free again",
    );
  });

  test.concurrent(
    "one that says keyReused where the same is under way",
    async () => {
      expect(
        await findBroken((store) => ({
          once: async (asked, work) => {
            const kept = await store.once(asked, work);

            if (kept.status === "underWay") {
              return { status: "keyReused" };
            }

            return kept;
          },
        })),
      ).toEqual([
        "twelve at the same moment are one, also when they reach two servers",
        "work that stumbles over its own twin hears what the twin has saved",
      ]);
    },
  );

  test.concurrent(
    "one that works first and looks for the key after that",
    async () => {
      expect(
        await findBroken((store) => ({
          once: async (asked, work) => {
            const answer = await work(null);

            if (answer.http !== 200) {
              return { status: "done", answer };
            }

            return store.once(asked, async () => answer);
          },
        })),
      ).toContain(
        "work that stumbles over its own twin hears what the twin has saved",
      );
    },
  );

  test.concurrent("a limit with one too many", async () => {
    expect(
      await findBroken((store) => ({
        limit: (asked) => store.limit({ ...asked, most: asked.most + 1 }),
      })),
    ).toEqual([
      "a limit lets in so many, also at the same moment and over two servers, and says until when",
      "a new time begins with nothing spent",
      "a limit that is full stays full, however much is forgotten",
    ]);
  });

  test.concurrent("a limit that names another end", async () => {
    expect(
      await findBroken((store) => ({
        limit: async (asked) => {
          const until = await store.limit(asked);

          if (until === null) {
            return null;
          }

          return until + 86_400_000;
        },
      })),
    ).toEqual([
      "a limit lets in so many, also at the same moment and over two servers, and says until when",
    ]);
  });

  test.concurrent("one that knows only its own server", async () => {
    expect(await findBroken(() => ({}), { other: memory() })).toEqual([
      "twelve at the same moment are one, also when they reach two servers",
      "a limit lets in so many, also at the same moment and over two servers, and says until when",
    ]);
  });

  test.concurrent("one that forgets how full a limit is", async () => {
    let turn = 0;

    expect(
      await findBroken((store) => ({
        limit: (asked) =>
          store.limit({ ...asked, name: `${asked.name} ${turn}` }),
        forget: async (before) => {
          turn += 1;

          return store.forget(before);
        },
      })),
    ).toContain("a limit that is full stays full, however much is forgotten");
  });

  test.concurrent("one that forgets everything", async () => {
    expect(
      await findBroken((store) => ({
        forget: () => store.forget(new Date(8.64e15)),
      })),
    ).toEqual(["old answers are forgotten, and only they"]);
  });
});

test("the laws have nothing against a store whose machine stands still for a moment", async () => {
  let asked = 0;

  expect(
    await findBroken((store) => ({
      limit: async (one) => {
        if (one.long === 1_000) {
          asked += 1;

          // The third one has to be refused, and until it is asked the second is over.
          if (asked === 3) {
            await wait(1_100);
          }
        }

        return store.limit(one);
      },
    })),
  ).toEqual([]);
});
