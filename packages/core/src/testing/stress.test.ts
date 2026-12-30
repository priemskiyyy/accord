import type { Tree } from "src/index";
import { query } from "src/index";
import { serve } from "src/server";
import type { Guards, Serve, Work } from "src/server";
import { api, signedIn } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import { createGuards } from "src/shop/createGuards.fixture";
import { createQuotes, quotes } from "src/shop/createQuotes.fixture";
import { createShopWorld } from "src/shop/createShopWorld.fixture";
import { createSmall } from "src/shop/createSmall.fixture";
import { createWork } from "src/shop/createWork.fixture";
import { createWorld } from "src/shop/createWorld.fixture";
import type { World } from "src/shop/createWorld.fixture";
import { samples } from "src/shop/samples.fixture";
import type { Person } from "src/shop/samples.fixture";
import { stress } from "src/testing";
import type { StressOptions } from "src/testing";
import { wait } from "src/testing/store/wait";
import { describe, expect, test } from "vitest";
import { z } from "zod";

type Bend = {
  guards?: (guards: Guards<Api>, world: World) => Partial<Guards<Api>>;
  folders?: (
    work: Work<Api>["folders"],
    world: World,
  ) => Partial<Work<Api>["folders"]>;
  serve?: (serve: Serve) => Serve;
  options?: Partial<StressOptions<Api, Person>>;
};

const run = ({
  guards = () => ({}),
  folders = () => ({}),
  serve: bend = (one) => one,
  options = {},
}: Bend) =>
  stress(api, {
    samples,
    turns: 25,
    create: () => {
      const world = createWorld();
      const halves = createGuards(world);
      const work = createWork(world);

      return {
        ...createShopWorld(null),
        serve: bend(
          serve(api, {
            guards: { ...halves, ...guards(halves, world) },
            work: {
              ...work,
              folders: { ...work.folders, ...folders(work.folders, world) },
            },
            report: () => "e1",
          }),
        ),
      };
    },
    ...options,
  });

test("the shop holds, whatever comes at the same moment", async () => {
  const { found, asked, operations, took, perSecond } = await stress(api, {
    samples,
    create: createShopWorld,
    devices: 10,
    turns: 60,
    seed: 3,
  });

  expect(found).toEqual([]);
  expect(asked).toBeGreaterThan(600);
  expect(perSecond).toBeGreaterThan(0);

  // Everything was tried, and most of it went well.
  expect(Object.keys(operations)).toHaveLength(8);
  expect(operations["folders.rename"]?.said["ok"]).toBeGreaterThan(10);

  const { half, most, nearlyAll, longest } = took;

  expect(half).toBeLessThanOrEqual(most);
  expect(most).toBeLessThanOrEqual(nearlyAll);
  expect(nearlyAll).toBeLessThanOrEqual(longest);
});

const holes: [string, string, Bend][] = [
  [
    "two writes read the same thing, and one of them is lost",
    "folders.rename: two answers have the same version of",
    {
      folders: ({ rename }) => ({
        rename: async (input, given) => {
          await wait(1);

          return rename(input, given);
        },
      }),
    },
  ],
  [
    "a mistake that only happens when two are at work",
    "folders.create: it broke",
    {
      folders: ({ create }) => {
        let atWork = 0;

        return {
          create: async (input, given) => {
            atWork += 1;

            try {
              await wait(1);

              if (atWork > 1) {
                throw new Error("deadlock detected");
              }

              return await create(input, given);
            } finally {
              atWork -= 1;
            }
          },
        };
      },
    },
  ],
  [
    "a key that keeps nothing",
    "folders.quotes.add: the same key was answered in two ways",
    {
      guards: () => ({
        once: async (_, next) => next({ tx: null }),
      }),
    },
  ],
  [
    "what is meant for one is shown to another when both ask at once",
    "both people see",
    {
      folders: ({ list }) => {
        let shared: ReturnType<typeof list> | null = null;

        return {
          // One question for everybody who asks at this moment, as a cache in front of a database does it.
          list: async (input, given) => {
            const asked = shared ?? wait(1).then(() => list(input, given));

            shared = asked;

            const rows = await asked;

            shared = null;

            return rows;
          },
        };
      },
    },
  ],
  [
    "a copy that is behind",
    "folders.get: an older one came after a newer one",
    {
      folders: ({ get }, world) => {
        const copies = new Map(world.folders);

        return {
          get: async (input, given) =>
            copies.get(input.id) ?? get(input, given),
        };
      },
    },
  ],
  [
    "an answer that is not kept",
    "was answered, and cannot be found any more",
    {
      folders: ({ create }, world) => ({
        create: async (input, given) => {
          const row = await create(input, given);

          if ("id" in row) {
            world.folders.delete(row.id);
          }

          return row;
        },
      }),
    },
  ],
  [
    "a question that nobody answers",
    "widget.get: no answer came within 1 seconds",
    {
      serve: (one) => async (path, asked) => {
        if (path === "widget.get") {
          await wait(60_000);
        }

        return one(path, asked);
      },
      options: { patience: "1s", turns: 4 },
    },
  ],
  [
    "a server that says what the contract does not have",
    "folders.list: it says something that the contract does not have: {",
    {
      serve: (one) => async (path, asked) => {
        if (path === "folders.list") {
          return { http: 200, body: { status: "ok", value: "nothing" } };
        }

        return one(path, asked);
      },
    },
  ],
  [
    "an input that only the contract allows",
    "folders.create: it refuses an input that the contract allows",
    {
      serve: (one) => async (path, asked) => {
        if (path === "folders.create") {
          return { http: 422, body: { status: "invalid", fields: {} } };
        }

        return one(path, asked);
      },
    },
  ],
];

describe("it finds", () => {
  test.each(holes)("%s", async (_, text, bend) => {
    const { found } = await run(bend);

    expect(found.join("\n")).toContain(text);
  });

  test("a rule that only the app knows", async () => {
    let world = createWorld();

    const { found } = await run({
      options: {
        create: () => {
          world = createWorld();

          const work = createWork(world);

          return {
            ...createShopWorld(null),
            serve: serve(api, {
              guards: createGuards(world),
              work: {
                ...work,
                folders: {
                  ...work.folders,
                  // The rule is asked before the row is written, and in between is time for another one.
                  create: async ({ name }, { user }) => {
                    if (world.getOwn(user).length >= 5) {
                      return { status: "folderLimit", most: 5 };
                    }

                    await wait(1);

                    const id = `folder_${world.next()}`;

                    const row = {
                      id,
                      name,
                      revision: 1,
                      owner: user.id,
                      secret: "",
                    };

                    world.folders.set(id, row);

                    return row;
                  },
                },
              },
            }),
          };
        },
        devices: 20,
        only: ["folders.create"],
        turns: 10,
        check: () => {
          const most = Math.max(
            ...[...world.users.values()].map(
              (user) => world.getOwn(user).length,
            ),
          );

          if (most > 5) {
            return ["somebody has more than five folders"];
          }

          return [];
        },
      },
    });

    expect(found).toEqual(["somebody has more than five folders"]);
  });
});

test("what belongs to everybody is no neighbour's, when somebody says so", async () => {
  const bend: Bend = {
    folders: (_, world) => ({
      list: async () => [...world.folders.values()],
    }),
    options: { only: ["folders.list"] },
  };

  expect((await run(bend)).found.join()).toContain("both people see");

  const { found } = await run({
    ...bend,
    options: { only: ["folders.list"], shared: ["folders.list"] },
  });

  expect(found).toEqual([]);
});

test("an id of somebody else in an input of one's own", async () => {
  const good = await stress(quotes, createQuotes({ isAsked: true }));

  expect(good.found).toEqual([]);
  expect(good.operations["quotes.get"]?.said["quoteNotFound"]).toBeGreaterThan(
    0,
  );

  const { found } = await stress(quotes, createQuotes({ isAsked: false }));

  expect(found).toContain(
    "quotes.get: somebody gets in with the `id` of somebody else",
  );
  expect(found).toContain(
    "quotes.edit: somebody gets in with the `id` of somebody else",
  );
});

test("a thing from a list for everybody is nobody's, wherever else it stands", async () => {
  const Slot = z.object({ id: z.string() });

  const slots: Tree = {
    slots: {
      free: query({
        input: z.object({}),
        output: z.array(Slot),
        fails: [],
        needs: [signedIn],
        holds: { thing: "slot", as: "many", id: "id" },
      }),
      liked: query({
        input: z.object({}),
        output: z.array(Slot),
        fails: [],
        needs: [signedIn],
        holds: { thing: "slot", as: "many", id: "id" },
      }),
    },
  };

  const all = [{ id: "slot_1" }, { id: "slot_2" }];

  const { found } = await stress(
    slots,
    createSmall(slots, {
      shared: ["slots.free"],
      samples: { slots: { free: () => ({}), liked: () => ({}) } },
      create: () => ({
        slots: { free: async () => all, liked: async () => all },
      }),
    }),
  );

  expect(found).toEqual([]);
});

test("two answers may go past each other when both were asked at once", async () => {
  let turn = 0;

  const { found } = await run({
    options: { devices: 2, turns: 100, only: ["folders.rename"] },
    serve: (one) => async (path, asked) => {
      const said = await one(path, asked);

      turn += 1;

      // The first of two takes longer on its way back.
      await wait((turn % 2) * 5);

      return said;
    },
  });

  expect(found).toEqual([]);
});

test("the same seed asks the same questions", async () => {
  const listen = async (seed: number) => {
    const heard: unknown[] = [];

    await run({
      serve: (one) => async (path, asked) => {
        heard.push([path, asked.body]);

        return one(path, asked);
      },
      options: { devices: 1, turns: 40, seed },
    });

    return heard;
  };

  expect(await listen(1)).toEqual(await listen(1));
  expect(await listen(1)).not.toEqual(await listen(2));
});

test("each device does something else", async () => {
  const heard = new Set<string>();

  await run({
    serve: (one) => async (path, asked) => {
      heard.add(path);

      return one(path, asked);
    },
    options: { devices: 8, turns: 1, loss: 0 },
  });

  expect(heard.size).toBeGreaterThan(2);
});

test("a patience that is none is a mistake", async () => {
  await expect(run({ options: { patience: "0s" } })).rejects.toThrow(
    'Accord: "0s" is no patience. Write it like "30s", at most 24 days.',
  );
});

test("nobody asks, and nothing is found", async () => {
  expect(await run({ options: { only: [] } })).toEqual({
    found: [],
    asked: 0,
    perSecond: 0,
    took: { half: 0, most: 0, nearlyAll: 0, longest: 0 },
    operations: {},
  });
});

test("an operation that takes away things without naming them can say so", async () => {
  const bend: Bend = {
    folders: ({ list }, world) => ({
      list: async (input, given) => {
        const [first, ...others] = world.getOwn(given.user);

        if (others.length > 0) {
          world.folders.delete(first?.id ?? "");
        }

        return list(input, given);
      },
    }),
  };

  expect((await run(bend)).found.join()).toContain("cannot be found any more");

  const { found } = await run({
    ...bend,
    options: { forgets: ["folders.list"] },
  });

  expect(found).toEqual([]);
});

test("the world is closed, also when the check breaks", async () => {
  let isClosed = false;

  const asked = run({
    options: {
      turns: 1,
      create: () => ({
        ...createShopWorld(null),
        close: () => {
          isClosed = true;
        },
      }),
      check: () => {
        throw new Error("no database");
      },
    },
  });

  await expect(asked).rejects.toThrow("no database");
  expect(isClosed).toBe(true);
});

test("a contract without a sample is a mistake", async () => {
  const gap: StressOptions<Api, Person> = {
    samples,
    create: createShopWorld,
  };

  Reflect.set(gap, "samples", { ...samples, widget: {} });

  await expect(stress(api, gap)).rejects.toThrow(
    'Accord: there is no example for "widget.get".',
  );
});
