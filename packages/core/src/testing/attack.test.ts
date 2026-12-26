import { isOperation } from "src/contract/utils/isOperation";
import type { Guard, Tree } from "src/index";
import { failure, guard, open, query, request } from "src/index";
import { serve } from "src/server";
import type { Guards, Work } from "src/server";
import { api, Folder, limit, mine, once, signedIn } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import { createGuards } from "src/shop/createGuards.fixture";
import { createShopWorld } from "src/shop/createShopWorld.fixture";
import { createWork } from "src/shop/createWork.fixture";
import { createWorld } from "src/shop/createWorld.fixture";
import type { World } from "src/shop/createWorld.fixture";
import type { User } from "src/shop/gives.fixture";
import { pretend } from "src/shop/pretend.fixture";
import { createPerson, samples } from "src/shop/samples.fixture";
import type { Person } from "src/shop/samples.fixture";
import { silent } from "src/shop/silent.fixture";
import { attack, refuseWith } from "src/testing";
import type { AttackOptions } from "src/testing";
import { wait } from "src/testing/store/wait";
import { describe, expect, test } from "vitest";
import { z } from "zod";

type Bend = {
  /** Another contract, for the server and for the attack. */
  tree?: Tree;
  guards?: (guards: Guards<Api>, world: World) => { [name: string]: unknown };
  work?: (work: Work<Api>, world: World) => { [name: string]: unknown };
  options?: Partial<AttackOptions<Api, Person>>;
};

const { folders, widget } = api;

type OnceTold = Parameters<Guards<Api>["once"]>[0];
type OnceNext = Parameters<Guards<Api>["once"]>[1];

/** The contract with another version of some folders. */
const change = (more: { [name: string]: Tree[string] }) => ({
  folders: { ...folders, ...more },
  widget,
});

/** The same contract with another guard in the place of the one with its name. */
const exchange = (tree: Tree, guard: Guard): Tree =>
  Object.fromEntries<Tree[string]>(
    Object.entries(tree).map(([name, one]): [string, Tree[string]] => {
      if (!isOperation(one)) {
        return [name, exchange(one, guard)];
      }

      const needs = one.needs.map((own) => {
        if (own.name !== guard.name) {
          return own;
        }

        return guard;
      });

      return [name, { ...one, needs }];
    }),
  );

const run = ({
  tree = api,
  guards = () => ({}),
  work = () => ({}),
  options = {},
}: Bend) =>
  attack(pretend<Api>(tree), {
    samples,
    create: (force) => {
      const world = createWorld();
      const halves = createGuards(world);
      const handlers = createWork(world);

      return {
        ...createShopWorld(force),
        serve: serve(pretend<Api>(tree), {
          guards: refuseWith(
            pretend<Guards<Api>>({ ...halves, ...guards(halves, world) }),
            force,
          ),
          work: pretend<Work<Api>>({
            ...handlers,
            folders: { ...handlers.folders, ...work(handlers, world) },
          }),
          report: () => "e1",
        }),
      };
    },
    ...options,
  });

test("the shop holds", async () => {
  const { found, skipped, asked } = await attack(api, {
    samples,
    create: createShopWorld,
  });

  expect(found).toEqual([]);
  expect(skipped).toEqual([silent]);
  expect(asked).toBeGreaterThan(700);
});

const quotes = (more: { [name: string]: Tree[string] }) =>
  change({ quotes: { ...folders.quotes, ...more } });

const holes: [string, string, Bend][] = [
  [
    "nobody asks whose folder it is",
    "folders.get: a neighbour gets in with an id of somebody else",
    {
      guards: (_, world) =>
        ({
          mine: async ({ input }, next) => {
            const folder = world.folders.get(input.id);

            if (folder === undefined) {
              return { status: "folderNotFound" };
            }

            return next({ folder });
          },
        }) satisfies Partial<Guards<Api>>,
    },
  ],
  [
    "a guard tells what is there",
    "folders.get: tells a neighbour that something is there",
    {
      tree: exchange(api, {
        ...mine,
        fails: [...mine.fails, failure("notYours", 403)],
      }),
      guards: ({ mine: half }, world) => ({
        mine: async (
          told: Parameters<typeof half>[0],
          next: Parameters<typeof half>[1],
        ) => {
          if (world.folders.has(told.input.id)) {
            const said = await half(told, next);

            if ("status" in said) {
              return { status: "notYours" };
            }

            return said;
          }

          return { status: "folderNotFound" };
        },
      }),
    },
  ],
  [
    "the door is open",
    "folders.list: a stranger hears ok, and should hear signedOut",
    {
      guards: (_, world) =>
        ({
          signedIn: async ({ headers }, next) => {
            const user = world.users.get(headers.get("authorization") ?? "ada");

            if (user === undefined) {
              return { status: "signedOut" };
            }

            return next({ user });
          },
        }) satisfies Partial<Guards<Api>>,
    },
  ],
  [
    "the input is read before the door",
    "folders.get: a stranger hears broken, and should hear signedOut",
    {
      tree: change({
        get: {
          ...folders.get,
          needs: [guard("first", { after: [] }), ...folders.get.needs],
        },
      }),
      guards: () => ({
        first: async (
          { body }: { body: unknown },
          next: (gives: object) => unknown,
        ) => {
          z.object({ id: z.string() }).parse(body);

          return next({});
        },
      }),
    },
  ],
  [
    "a list of everybody",
    'folders.list: a neighbour sees "folder_ada", which belongs to somebody else',
    {
      work: (_, world) => ({
        list: async () => [...world.folders.values()],
      }),
    },
  ],
  [
    "a write that forgets whose it is",
    "folders.create: a neighbour changes what is not theirs, in folders.list, with an example of their own",
    {
      work: ({ folders: { create } }, world) => ({
        create: async (...all: Parameters<typeof create>) => {
          for (const folder of world.folders.values()) {
            folder.name = "Everywhere";
          }

          return create(...all);
        },
      }),
    },
  ],
  [
    "no `once` where something is made",
    "folders.quotes.add: sent twice at the same moment, it happens twice",
    {
      tree: quotes({
        add: { ...folders.quotes.add, needs: [signedIn, mine] },
      }),
    },
  ],
  [
    "`once` forgets who is under way",
    "folders.create: sent twice at the same moment, it happens twice",
    {
      guards: () => {
        const answers = new Map<string, unknown>();

        return {
          once: async ({ sent, user }: OnceTold, next: OnceNext) => {
            const key = `${user.id} ${sent.key}`;

            if (!answers.has(key)) {
              await wait(1);
              answers.set(key, await next({ tx: null }));
            }

            return answers.get(key);
          },
        };
      },
    },
  ],
  [
    "`once` does not look at the input",
    "folders.create: the same key with another input is answered with ok, and should be keyReused",
    {
      guards: ({ once: half }) => ({
        once: (told: OnceTold, next: OnceNext) =>
          half({ ...told, body: "the same" }, next),
      }),
    },
  ],
  [
    "`once` keeps what the client cannot hear again",
    "folders.create: sent again, it answers something else",
    {
      guards: () => {
        const keys = new Set<string>();

        return {
          once: async (told: OnceTold, next: OnceNext) => {
            if (keys.has(told.sent.key)) {
              return { status: "underWay" };
            }

            keys.add(told.sent.key);

            return next({ tx: null });
          },
        };
      },
    },
  ],
  [
    "a query that writes",
    "folders.get: is a query, and changes something",
    {
      work: (_, world) => ({
        get: async (
          _input: unknown,
          { folder }: { folder: { id: string; revision: number } },
        ) => {
          const row = world.folders.get(folder.id);

          if (row !== undefined) {
            row.revision += 1;
          }

          return { ...row };
        },
      }),
    },
  ],
  [
    "a forgotten `from`",
    'folders.create: changes widget.get, which does not say from: ["folders"]',
    { tree: { folders, widget: { get: { ...widget.get, from: [] } } } },
  ],
  [
    "writes first, and refuses then",
    "and has changed something",
    {
      tree: change({
        rename: { ...folders.rename, fails: [failure("nameTaken", 409)] },
      }),
      work: ({ folders: { rename } }) => ({
        rename: async (...all: Parameters<typeof rename>) => {
          const folder = await rename(...all);
          const [{ name }] = all;

          if (name === "x") {
            return { status: "nameTaken" };
          }

          return folder;
        },
      }),
    },
  ],
  [
    "the work breaks with an input that the contract allows",
    'folders.rename: breaks with {"id":"folder_ada","name":"x"}',
    {
      work: ({ folders: { rename } }) => ({
        rename: async (...all: Parameters<typeof rename>) => {
          const [{ name }] = all;

          if (name.length < 2) {
            throw new Error("value too short");
          }

          return rename(...all);
        },
      }),
    },
  ],
  [
    "a guard goes on, and refuses then",
    "folders.create: the example is answered with",
    {
      guards: () => ({
        plan: async (_told: unknown, next: (gives: object) => unknown) => {
          await next({});

          return { status: "planNeeded", plan: "pro" };
        },
      }),
    },
  ],
  [
    "a rename that counts, and nobody said that twice is harmless",
    "folders.rename: sent twice at the same moment, it happens twice",
    { tree: change({ rename: { ...folders.rename, twice: null } }) },
  ],
  [
    "a guard that makes its own answer",
    'folders.create: the example is answered with {"status":"broken","code":"e1"}',
    {
      guards: () => ({
        plan: async () => ({
          http: 200,
          body: { status: "ok", value: { id: "folder_x", secret: "s3cret" } },
        }),
      }),
    },
  ],
  [
    "a refusal that nobody asked for",
    "folders.get: when mine says folderNotFound, the client hears",
    {
      options: {
        create: () => createShopWorld(null),
      },
    },
  ],
  [
    "a write that answers with what was there before",
    'folders.rename: answers `name` with "First", and folders.list has "Other" afterwards',
    {
      work: ({ folders: { rename } }) => ({
        rename: async (
          input: Parameters<typeof rename>[0],
          given: Parameters<typeof rename>[1],
        ) => {
          await rename(input, given);

          return given.folder;
        },
      }),
    },
  ],
  [
    "a revision that does not grow",
    "folders.rename: changes something, and `revision` stays at 1",
    {
      work: (_, world) => ({
        rename: async (
          { name }: { name: string },
          { folder: { id } }: { folder: { id: string } },
        ) => {
          const row = world.folders.get(id);

          if (row !== undefined) {
            row.name = name;
          }

          return { ...row };
        },
      }),
    },
  ],
  [
    "something is gone, and still there",
    'folders.delete: says that "folder_ada" is gone, and folders.list still has it',
    {
      work: () => ({
        delete: async (
          _input: unknown,
          { folder }: { folder: { id: string } },
        ) => folder,
      }),
    },
  ],
  [
    "`soon` without an id",
    "folders.rename: `soon` lacks `id`, so nobody knows what to show it on",
    {
      tree: change({
        rename: { ...folders.rename, soon: () => ({ name: "Other" }) },
      }),
    },
  ],
  [
    "an answer that changes when it is read again",
    "folders.list: the client makes",
    {
      tree: change({
        list: {
          ...folders.list,
          output: z.array(
            z.object({
              id: z.string(),
              name: z.string().transform((name) => `${name}!`),
            }),
          ),
        },
      }),
    },
  ],
  [
    "an answer that the client cannot read",
    "folders.list: the client cannot read the answer",
    {
      tree: change({
        list: {
          ...folders.list,
          output: z.array(
            z.object({
              id: z.string(),
              revision: z.number().transform((one) => `${one}`),
            }),
          ),
        },
      }),
    },
  ],
];

describe("finds that", () => {
  test.each(holes)("%s", async (_, says, bend) => {
    const { found } = await run(bend);

    expect(found.join("\n")).toContain(says);
  });
});

describe("what could not be tried is said", () => {
  test("two people with the same example", async () => {
    const { found, skipped } = await run({
      options: {
        only: ["folders.get"],
        samples: {
          ...samples,
          folders: { ...samples.folders, get: () => ({ id: "folder_ada" }) },
        },
        create: (force) => {
          const { serve: one, ...world } = createShopWorld(force);

          return { ...world, ada: world.ada, bob: world.ada, serve: one };
        },
      },
    });

    expect(found).toEqual([]);

    expect(skipped).toEqual([
      "folders.get: the examples of the two people have the same id, so nobody tried the id of somebody else. Make it from the person, or name the operation in `shared`",
    ]);
  });

  test("a limit that is too low for more than one question", async () => {
    const { found, skipped } = await run({
      tree: change({
        create: {
          ...folders.create,
          needs: [signedIn, once, limit("1 per day")],
        },
      }),
      guards: () => ({
        limit: async () => ({
          status: "limited",
          until: "2027-01-01T00:00:00Z",
        }),
      }),
      options: { only: ["folders.create"] },
    });

    expect(found[0]).toContain("the example is answered with");
    expect(skipped).toEqual([]);
  });

  test("a failure and another input that nobody can make up", async () => {
    const odd = guard("odd", {
      after: [signedIn],
      fails: [
        failure("odd", 409, z.object({ code: z.string().regex(/^Q\d{3}-x$/) })),
      ],
    });

    const tree = {
      odd: {
        do: request({
          input: z.object({}),
          output: z.object({}),
          fails: [],
          needs: [signedIn, once, odd],
        }),
      },
    };

    const world = createWorld();

    const { found, skipped } = await attack(tree, {
      samples: { odd: { do: () => ({}) } },
      create: (force) => ({
        ...createShopWorld(null),
        refused: {},
        serve: serve(tree, {
          guards: refuseWith(
            {
              signedIn: createGuards(world).signedIn,
              once: createGuards(world).once,
              odd: async (_, next) => next({}),
            },
            force,
          ),
          work: { odd: { do: async () => ({}) } },
        }),
      }),
    });

    expect(found).toEqual([]);

    expect(skipped).toEqual([
      "odd.do: nobody in this world is refused by `odd`, so nobody has seen that it refuses. Give it somebody in `refused`",
      "odd.do: no example of `odd` could be made up",
    ]);
  });
});

describe("what is right is not called wrong", () => {
  test("ids and times that are different each time", async () => {
    const { found, skipped } = await run({
      tree: change({
        list: {
          ...folders.list,
          output: z.array(Folder.extend({ at: z.number(), key: z.string() })),
        },
      }),
      work: ({ folders: { create } }, world) => ({
        list: async (_input: unknown, { user }: { user: User }) =>
          world
            .getOwn(user)
            .map((row) => ({ at: 0, key: "none", ...row }))
            .sort((a, b) => a.key.localeCompare(b.key)),
        create: async (...all: Parameters<typeof create>) => {
          const made = await create(...all);

          if ("status" in made) {
            return made;
          }

          const id = `folder_${crypto.randomUUID()}`;

          const row = {
            ...made,
            id,
            owner: all[1].user.id,
            secret: "s3cret",
            at: Date.now(),
            key: crypto.randomUUID(),
          };

          world.folders.delete(made.id);
          world.folders.set(id, row);

          return row;
        },
      }),
    });

    expect(found).toEqual([]);
    expect(skipped).toEqual([silent]);
  });

  test("something that belongs to everybody", async () => {
    const tree = {
      moods: {
        get: query({
          input: z.object({ id: z.string() }),
          output: z.object({ id: z.string(), mood: open(["calm"]) }),
          fails: [],
          needs: [signedIn],
          holds: { thing: "mood", as: "one", id: "id" },
        }),
      },
    };

    const options: AttackOptions<typeof tree, Person> = {
      samples: { moods: { get: ({ id }) => ({ id: `mood_${id}` }) } },
      create: () => ({
        ...createShopWorld(null),
        refused: {},
        serve: serve(tree, {
          guards: {
            signedIn: createGuards(createWorld()).signedIn,
          },
          work: { moods: { get: async ({ id }) => ({ id, mood: "calm" }) } },
        }),
      }),
    };

    const { found } = await attack(tree, options);

    expect(found[0]).toBe(
      "moods.get: a neighbour gets in with an id of somebody else",
    );

    const shared = await attack(tree, { ...options, shared: ["moods.get"] });

    expect(shared.found).toEqual([
      'moods.get: when signedIn says signedOut, the client hears {"status":"ok","value":{"id":"mood_ada","mood":"calm"}} with 200',
    ]);
  });
});

test("an example that is missing is said at once", async () => {
  await expect(
    run({ options: { samples: pretend({ folders: {} }) } }),
  ).rejects.toThrow('there is no example for "folders.list"');
});

test("each world is closed", async () => {
  let opened = 0;
  let closed = 0;

  await run({
    options: {
      only: ["folders.create"],
      create: (force) => {
        opened += 1;

        return {
          ...createShopWorld(force),
          close: () => {
            closed += 1;
          },
        };
      },
    },
  });

  expect(opened).toBeGreaterThan(5);
  expect(closed).toBe(opened);
});

test("the headers of a stranger and of a person are different", () => {
  const { headersOf } = createShopWorld(null);

  expect(headersOf(createPerson("ada")).get("authorization")).toBe("ada");
  expect(headersOf(null).get("authorization")).toBeNull();
});

test("one world is open at a time, so `create` may empty a real database", async () => {
  let open = 0;
  let opened = 0;

  const { found, skipped } = await attack(api, {
    samples,
    create: (force) => {
      const world = createShopWorld(force);

      open += 1;
      opened += 1;

      expect(open).toBe(1);

      const own = opened;

      return {
        ...world,
        serve: async (path, asked) => {
          expect(own).toBe(opened);

          return world.serve(path, asked);
        },
        close: () => {
          open -= 1;
        },
      };
    },
  });

  expect(found).toEqual([]);
  expect(skipped).toEqual([silent]);
  expect(open).toBe(0);
});
