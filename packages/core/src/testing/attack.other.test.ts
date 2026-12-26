import { version } from "src/guards";
import type { Answer, Tree } from "src/index";
import { anyone, failure, guard, query, request } from "src/index";
import { atLeast, serve } from "src/server";
import type { Guards } from "src/server";
import { signedIn } from "src/shop/api.fixture";
import { createGuards } from "src/shop/createGuards.fixture";
import { createWorld } from "src/shop/createWorld.fixture";
import { createPerson } from "src/shop/samples.fixture";
import { attack, refuseWith } from "src/testing";
import type { AttackOptions } from "src/testing";
import { describe, expect, test } from "vitest";
import { z } from "zod";

// Another contract, with what the shop does not have: ids that are numbers, an input with more inside, and a door that is not the first one.

type Row = { id: number; owner: string; tags: string[] };

const Note = z.object({ id: z.number(), tags: z.array(z.string()) });

const known = guard("known", {
  after: [signedIn],
  reads: z.object({ id: z.number() }),
});

const tree = {
  notes: {
    all: query({
      input: z.object({}),
      output: z.array(Note),
      fails: [],
      needs: [anyone, version, signedIn],
      holds: { thing: "note", as: "many", id: "id" },
    }),
    tag: request({
      input: z.object({
        id: z.number(),
        tags: z.array(z.object({ text: z.string().max(20) })),
      }),
      output: Note,
      fails: [],
      needs: [signedIn, known],
      twice: "harmless",
      holds: { thing: "note", as: "one", id: "id" },
    }),
  },
  help: {
    get: query({
      input: z.object({ topic: z.string() }),
      output: z.object({ text: z.string() }),
      fails: [],
      needs: [anyone],
    }),
  },
};

type Notes = typeof tree;
type Options = AttackOptions<Notes, { id: string; note: number }>;

const createOptions = ({
  isKind = true,
  least = "1.0.0",
}: {
  /** Whether the server finds a note only for the person whose it is. */
  isKind?: boolean;
  least?: "1.0.0" | "2.0.0";
} = {}): Options => ({
  samples: {
    notes: {
      all: () => ({}),
      tag: ({ note }) => ({ id: note, tags: [{ text: "new" }] }),
    },
    help: { get: () => ({ topic: "ids-1" }) },
  },
  sends: { version: { app: "1.4.0" } },
  create: (force) => {
    const rows = new Map<number, Row>([
      [1, { id: 1, owner: "ada", tags: ["a"] }],
      [2, { id: 2, owner: "bob", tags: [] }],
    ]);

    const guards: Guards<Notes> = {
      signedIn: createGuards(createWorld()).signedIn,
      version: atLeast(least),
      known: async ({ input, user }, next) => {
        if (isKind && rows.get(input.id)?.owner !== user.id) {
          throw new Error("not found");
        }

        return next({});
      },
    };

    return {
      serve: serve(tree, {
        guards: refuseWith(guards, force),
        work: {
          notes: {
            all: async (_, { user }) =>
              [...rows.values()].flatMap((row) => {
                if (row.owner !== user.id) {
                  return [];
                }

                return [row];
              }),
            tag: async ({ id, tags }) => {
              const row = {
                owner: "nobody",
                ...rows.get(id),
                id,
                tags: tags.map(({ text }) => text),
              };

              rows.set(id, row);

              return row;
            },
          },
          help: { get: async ({ topic }) => ({ text: `About ${topic}` }) },
        },
        report: () => "e1",
      }),
      ada: { id: "ada", note: 1 },
      bob: { id: "bob", note: 2 },
      headersOf: (person) => {
        if (person === null) {
          return new Headers();
        }

        return new Headers({ authorization: createPerson(person.id).id });
      },
    };
  },
});

describe("another contract", () => {
  test("a guard that breaks for what is not there is heard for a bad input as well", async () => {
    const { found } = await attack(tree, createOptions());

    expect(found).toEqual([
      expect.stringContaining('notes.tag: breaks with {"id":0'),
    ]);
  });

  test("ids that are numbers belong to somebody too", async () => {
    const { found } = await attack(tree, createOptions({ isKind: false }));

    expect(found).toEqual([
      "notes.tag: a neighbour gets in with an id of somebody else",
      "notes.tag: a neighbour changes what is not theirs, in notes.all",
    ]);
  });

  test("an app that is too old hears it for its example", async () => {
    const { found } = await attack(tree, createOptions({ least: "2.0.0" }));

    expect(found).toContain(
      'notes.all: the example is answered with {"status":"outdated","least":"2.0.0"}',
    );
  });
});

describe("ids", () => {
  const createThings = (id: RegExp) => ({
    things: {
      get: query({
        input: z.object({ id: z.string().regex(id), at: z.array(z.string()) }),
        output: z.object({ id: z.string() }),
        fails: [failure("thingNotFound", 404)],
        needs: [signedIn],
      }),
    },
    names: {
      all: query({
        input: z.object({}),
        output: z.array(z.string()),
        fails: [],
        needs: [signedIn],
      }),
    },
  });

  const run = (
    id: RegExp,
    idOf: (person: { id: string }) => string,
    shared: "things.get"[] = [],
  ) => {
    const things = createThings(id);

    return attack(things, {
      shared,
      samples: {
        things: {
          get: (me: { id: string }) => ({ id: idOf(me), at: [`at-${me.id}`] }),
        },
        names: { all: () => ({}) },
      },
      create: () => ({
        serve: serve(things, {
          guards: { signedIn: createGuards(createWorld()).signedIn },
          work: {
            things: {
              get: async ({ id: asked }, { user }) => {
                const isTheirs = ["ada", "bob"].some(
                  (name) => name !== user.id && asked.startsWith(name),
                );

                if (isTheirs) {
                  return { status: "thingNotFound" };
                }

                return { id: asked };
              },
            },
            names: { all: async () => ["ada-1", "bob-1", "Everybody"] },
          },
        }),
        ada: { id: "ada" },
        bob: { id: "bob" },
        headersOf: (person) => new Headers({ authorization: person?.id ?? "" }),
      }),
    });
  };

  test("the same one for two people is said", async () => {
    const { skipped } = await run(/^only-this-1$/, () => "only-this-1");

    expect(skipped).toEqual([
      expect.stringContaining(
        "the examples of the two people have the same id",
      ),
    ]);
  });

  test("one that nobody can make up is said", async () => {
    const { skipped } = await run(/^(?:ada|bob)-1$/, ({ id }) => `${id}-1`);

    expect(skipped).toEqual([
      'things.get: no other id like "ada-1" could be made up',
    ]);
  });

  test("one that is only seen belongs to somebody as well, unless the thing is for everybody", async () => {
    const id = /^\w+-\d$/;
    const { found } = await run(id, (me) => `${me.id}-1`);

    expect(found).toContain(
      'names.all: a neighbour sees "ada-1", which belongs to somebody else',
    );

    const open = await run(id, (me) => `${me.id}-1`, ["things.get"]);

    expect(open.found.join("\n")).not.toContain("a neighbour");
  });

  test("a tree that is empty has nothing to attack", async () => {
    const empty: Tree = {};

    const { found, asked } = await attack(empty, {
      samples: {},
      sends: {},
      create: () => ({
        serve: async () => ({ http: 200, body: { status: "ok" } }),
        ada: null,
        bob: null,
        headersOf: () => new Headers(),
      }),
    });

    expect([found, asked]).toEqual([[], 0]);
  });
});

describe("a server that is not ours", () => {
  /** What stands in front of a good server, and is wrong. */
  const run = (
    bend: (told: {
      path: string;
      body: unknown;
      rows: { count: number };
      answer: Answer;
    }) => Answer,
  ) => {
    const one = {
      counts: {
        get: query({
          input: z.object({}),
          output: z.object({ count: z.number() }),
          fails: [],
          needs: [anyone],
        }),
        add: request({
          input: z.object({ by: z.number() }),
          output: z.object({}),
          fails: [],
          needs: [anyone],
          twice: "harmless",
        }),
      },
    };

    return attack(one, {
      samples: { counts: { get: () => ({}), add: () => ({ by: 1 }) } },
      create: () => {
        const rows = { count: 0 };

        const server = serve(one, {
          guards: {},
          work: {
            counts: {
              get: async () => ({ count: rows.count }),
              add: async () => ({}),
            },
          },
        });

        return {
          serve: async (path, asked) =>
            bend({
              path,
              body: asked.body,
              rows,
              answer: await server(path, asked),
            }),
          ada: null,
          bob: null,
          headersOf: () => new Headers(),
        };
      },
    });
  };

  test("refuses as invalid, and has done it", async () => {
    const { found } = await run(({ path, rows, answer }) => {
      if (path === "counts.add" && answer.body.status === "invalid") {
        rows.count += 1;
      }

      return answer;
    });

    expect(found).toEqual([
      "counts.add: refuses an input as invalid, and has changed something",
    ]);
  });

  test("takes rubbish", async () => {
    const { found } = await run(({ path, answer }) => {
      if (path === "counts.add") {
        return { http: 200, body: { status: "ok", value: {} } };
      }

      return answer;
    });

    expect(found).toEqual([
      expect.stringMatching(/^counts\.add: answers .* with ok$/),
    ]);
  });

  test("has a limit that is too low to try anything", async () => {
    let asked = 0;

    const { skipped } = await run(({ path, answer }) => {
      if (path !== "counts.add" || answer.body.status === "invalid") {
        return answer;
      }

      asked += 1;

      // The example itself is let in.
      if (asked === 1) {
        return answer;
      }

      return { http: 429, body: { status: "limited", until: "tomorrow" } };
    });

    expect(skipped).toEqual([
      "counts.add: the limit is too low to try more than one input",
    ]);
  });
});
