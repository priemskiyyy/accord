import type { Tree } from "src/index";
import { failure, guard, pages, query, request } from "src/index";
import { keep, memory } from "src/server";
import { once, signedIn } from "src/shop/api.fixture";
import { createQuotes, quotes } from "src/shop/createQuotes.fixture";
import { createSmall } from "src/shop/createSmall.fixture";
import type { Next, Person, User } from "src/shop/createSmall.fixture";
import { pretend } from "src/shop/pretend.fixture";
import { attack } from "src/testing";
import { wait } from "src/testing/store/wait";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const none = z.object({});
const Quote = z.object({ id: z.string(), text: z.string() });

const createKeep = (): { once: (told: object, next: Next) => unknown } =>
  pretend(keep({ store: memory(), who: ({ user }: User) => user.id }));

const run = (tree: Tree, options: Parameters<typeof createSmall>[1]) =>
  attack(tree, createSmall(tree, options));

describe("finds that", () => {
  test("a guard asks for one id, and nobody for the other", async () => {
    const good = await attack(quotes, createQuotes({ isAsked: true }));

    expect(good).toMatchObject({ found: [], skipped: [] });

    const { found } = await attack(quotes, createQuotes({ isAsked: false }));

    expect(found).toEqual([
      "quotes.get: a neighbour gets in with the `id` of somebody else, in an input of their own",
      "quotes.edit: a neighbour gets in with the `id` of somebody else, in an input of their own",
      "quotes.edit: a neighbour changes what is not theirs, in quotes.list",
    ]);
  });

  test("the key of one person opens what another one has kept", async () => {
    const tree = {
      notes: {
        add: request({
          input: z.object({ text: z.string() }),
          output: Quote,
          fails: [],
          needs: [signedIn, once],
        }),
      },
    };

    const options = {
      samples: { notes: { add: () => ({ text: "x" }) } },
      create: () => ({
        notes: {
          add: async ({ text }: { text: string }) => ({
            id: crypto.randomUUID(),
            text,
          }),
        },
      }),
    };

    expect(await run(tree, options)).toMatchObject({ found: [], skipped: [] });

    const { found } = await run(tree, {
      ...options,
      guards: { ...keep({ store: memory(), who: () => "everybody" }) },
    });

    expect(found).toEqual([
      "notes.add: with the same key, somebody else hears what the first one has sent. `who` of `keep` has to say who asks",
    ]);
  });

  test("a key opens another id, when nobody has looked at the id before", async () => {
    const mine = guard("mine", {
      reads: z.object({ id: z.string() }),
      after: [signedIn],
    });

    const tree = {
      notes: {
        delete: request({
          input: z.object({ id: z.string() }),
          output: z.object({ id: z.string() }),
          fails: [],
          needs: [signedIn, once, mine],
        }),
      },
    };

    const options = {
      samples: { notes: { delete: ({ id }: Person) => ({ id: `${id}_1` }) } },
      guards: { mine: async (_: unknown, next: Next) => next({}) },
      create: () => ({
        notes: { delete: async ({ id }: { id: string }) => ({ id }) },
      }),
    };

    const { skipped } = await run(tree, options);

    expect(skipped).toEqual([]);
  });

  test("a field that the example does not have breaks the work", async () => {
    const { found } = await run(
      {
        notes: {
          list: pages({
            input: none,
            item: Quote,
            fails: [],
            needs: [signedIn],
          }),
        },
      },
      {
        samples: { notes: { list: () => ({}) } },
        create: () => ({
          notes: {
            list: async ({ cursor }: { cursor: string | null }) => {
              const after: unknown =
                cursor === null ? null : JSON.parse(cursor);

              return { items: [], next: after === 1 ? "2" : null };
            },
          },
        }),
      },
    );

    expect(found).toEqual(['notes.list: breaks with {"cursor":""}']);
  });

  test("two get the same thing when they ask at the same moment", async () => {
    const tree = {
      slots: {
        book: request({
          input: z.object({ slot: z.string() }),
          output: Quote,
          fails: [failure("slotTaken", 409)],
          needs: [signedIn, once],
        }),
      },
    };

    const createBook = (long: number) => () => {
      const taken = new Set<string>();

      return {
        slots: {
          book: async ({ slot }: { slot: string }) => {
            if (taken.has(slot)) {
              return { status: "slotTaken" };
            }

            if (long > 0) {
              await wait(long);
            }

            taken.add(slot);

            return { id: crypto.randomUUID(), text: slot };
          },
        },
      };
    };

    const samples = {
      slots: { book: ({ at }: Person) => ({ slot: `slot_${at}` }) },
    };

    expect((await run(tree, { samples, create: createBook(1) })).found).toEqual(
      [
        "slots.book: two at the same moment both hear ok, and one after the other the second hears slotTaken. Look and take in one step",
      ],
    );
    expect((await run(tree, { samples, create: createBook(0) })).found).toEqual(
      [],
    );
  });
});

test("says which requests the contract says nothing about", async () => {
  const { found, skipped } = await run(
    {
      mails: {
        send: request({
          input: z.object({ to: z.string() }),
          output: none,
          fails: [],
          needs: [signedIn],
        }),
      },
    },
    {
      samples: { mails: { send: () => ({ to: "x" }) } },
      create: () => ({ mails: { send: async () => ({}) } }),
    },
  );

  expect(found).toEqual([]);
  expect(skipped).toEqual([
    'mails.send: says neither `once` nor `twice`, so the client never sends it again when an answer is lost. Give it `once`, or say `twice: "harmless"` when a second time changes nothing',
  ]);
});

describe("what is right is not called wrong", () => {
  test("a clock", async () => {
    const { found, skipped } = await run(
      {
        clock: {
          get: query({
            input: none,
            output: z.object({ now: z.iso.datetime(), zone: z.string() }),
            fails: [],
            needs: [signedIn],
          }),
        },
        names: {
          set: request({
            input: z.object({ name: z.string() }),
            output: none,
            fails: [],
            needs: [signedIn],
            twice: "harmless",
          }),
        },
      },
      {
        samples: {
          clock: { get: () => ({}) },
          names: { set: () => ({ name: "x" }) },
        },
        create: () => ({
          clock: {
            get: async () => {
              await wait(2);

              return { now: new Date().toISOString(), zone: "UTC" };
            },
          },
          names: { set: async () => ({}) },
        }),
      },
    );

    expect(found).toEqual([]);
    expect(skipped).toEqual([
      "clock.get: `now` is another one each time, so nobody can see whether something changes it",
    ]);
  });

  test("ids that are numbers, beside other numbers", async () => {
    const Row = z.object({ id: z.int(), revision: z.int() });

    const own = guard("own", {
      after: [signedIn],
      reads: z.object({ id: z.int() }),
      fails: [failure("rowNotFound", 404)],
    });

    const { found } = await run(
      {
        rows: {
          list: query({
            input: none,
            output: z.array(Row),
            fails: [],
            needs: [signedIn],
            holds: { thing: "row", as: "many", id: "id" },
          }),
          get: query({
            input: z.object({ id: z.int(), most: z.int() }),
            output: Row,
            fails: [],
            needs: [signedIn, own],
            holds: { thing: "row", as: "one", id: "id" },
          }),
        },
      },
      {
        samples: {
          rows: {
            list: () => ({}),
            get: ({ at }: Person) => ({ id: at, most: at }),
          },
        },
        guards: {
          own: async (
            { user, input }: User & { input: { id: number } },
            next: Next,
          ) => {
            if ([null, "ada", "bob"][input.id] !== user.id) {
              return { status: "rowNotFound" };
            }

            return next({});
          },
        },
        create: () => ({
          rows: {
            list: async (_: unknown, { user }: User) => [
              { id: user.id === "ada" ? 1 : 2, revision: 1 },
            ],
            get: async ({ id }: { id: number }) => ({ id, revision: 1 }),
          },
        }),
      },
    );

    expect(found).toEqual([]);
  });

  test("a list of everybody that somebody else has changed", async () => {
    const { found } = await run(
      {
        slots: {
          free: query({
            input: none,
            output: z.array(Quote),
            fails: [],
            needs: [signedIn],
            holds: { thing: "slot", as: "many", id: "id" },
          }),
          take: request({
            input: z.object({ slot: z.string() }),
            output: none,
            fails: [],
            needs: [signedIn],
            twice: "harmless",
          }),
        },
      },
      {
        shared: ["slots.free"],
        samples: {
          slots: {
            free: () => ({}),
            take: ({ at }: Person) => ({ slot: `slot_${at}` }),
          },
        },
        create: () => {
          const free = new Set(["slot_1", "slot_2", "slot_3"]);

          return {
            slots: {
              free: async () => [...free].map((id) => ({ id, text: "x" })),
              take: async ({ slot }: { slot: string }) => {
                free.delete(slot);

                return {};
              },
            },
          };
        },
      },
    );

    expect(found).toEqual([]);
  });
});

describe("the same key with something else", () => {
  const input = z.object({
    id: z.string(),
    color: z.enum(["red", "blue"]).optional(),
  });

  const mine = guard("mine", {
    reads: z.object({ id: z.string() }),
    after: [signedIn],
    fails: [failure("notFound", 404)],
  });

  const tryKey = (
    one: typeof input,
    sample: object,
    { isForgetful }: { isForgetful: boolean },
  ) => {
    const { once: keep } = createKeep();

    return run(
      {
        notes: {
          paint: request({
            input: one,
            output: none,
            fails: [],
            needs: [signedIn, mine, once],
          }),
        },
      },
      {
        samples: {
          notes: { paint: ({ id }: Person) => ({ id: `${id}_1`, ...sample }) },
        },
        guards: {
          mine: async (
            { user, input: { id } }: User & { input: { id: string } },
            next: Next,
          ) => {
            if (!id.startsWith(user.id)) {
              return { status: "notFound" };
            }

            return next({});
          },
          ...(isForgetful
            ? {
                // Whoever writes `once` alone may forget to look at the input.
                once: async (told: { body: object }, next: Next) =>
                  keep({ ...told, body: {} }, next),
              }
            : {}),
        },
        create: () => ({ notes: { paint: async () => ({}) } }),
      },
    );
  };

  test.each([
    ["one of the other words", { color: "red" }],
    ["a field that the example leaves out", {}],
  ])("%s is tried", async (_, sample) => {
    expect(await tryKey(input, sample, { isForgetful: false })).toMatchObject({
      found: [],
      skipped: [],
    });
    expect((await tryKey(input, sample, { isForgetful: true })).found).toEqual([
      "notes.paint: the same key with another input is answered with ok, and should be keyReused",
    ]);
  });

  test("is looked for in lists and in numbers, and said when nobody finds it", async () => {
    const list = z.object({ id: z.string(), all: z.array(z.int()) });

    const either = z.object({
      id: z.string(),
      size: z.union([
        z.enum(["small", "large"]),
        z.url().refine((text) => text !== "a"),
      ]),
    });

    const only = z.string().refine((text) => text === "a");

    const tryOther = (one: z.ZodObject, sample: object) =>
      tryKey(pretend(one), sample, { isForgetful: false });

    expect((await tryOther(list, { all: [7] })).skipped).toEqual([]);
    expect((await tryOther(either, { size: "large" })).skipped).toEqual([]);
    expect(
      (await tryOther(z.object({ id: z.string(), only }), { only: "a" }))
        .skipped,
    ).toEqual([
      "notes.paint: no other input could be made up to send with the same key",
    ]);
  });

  test("is no gap where nothing else could be sent", async () => {
    expect(
      await tryKey(
        pretend(z.object({ id: z.string(), kind: z.literal("a") })),
        { kind: "a" },
        { isForgetful: false },
      ),
    ).toMatchObject({
      found: [],
      skipped: [],
    });
  });
});

describe("a guard that looks at the person", () => {
  const role = guard("role", {
    takes: z.enum(["editor", "admin"]),
    after: [signedIn],
    fails: [failure("notAllowed", 403)],
  });

  const tree = {
    notes: {
      list: query({
        input: none,
        output: z.array(Quote),
        fails: [],
        needs: [signedIn, role("editor")],
      }),
      clear: request({
        input: none,
        output: none,
        fails: [],
        needs: [signedIn, role("admin")],
        twice: "harmless",
      }),
    },
  };

  const roles = new Map([
    ["ada", 2],
    ["bob", 2],
    ["editor", 1],
    ["guest", 0],
  ]);

  const tryRoles = (
    refused: { [guard: string]: Person } | undefined,
    least = { editor: 1, admin: 2 },
  ) =>
    run(tree, {
      samples: { notes: { list: () => ({}), clear: () => ({}) } },
      guards: {
        role: async (
          { user, options }: User & { options: "editor" | "admin" },
          next: Next,
        ) => {
          if ((roles.get(user.id) ?? 0) < least[options]) {
            return { status: "notAllowed" };
          }

          return next({});
        },
      },
      refused,
      create: () => ({
        notes: { list: async () => [], clear: async () => ({}) },
      }),
    });

  const guest = { id: "guest", at: 3 };
  const editor = { id: "editor", at: 4 };

  test("has to refuse somebody", async () => {
    expect(await tryRoles({ role: guest })).toMatchObject({
      found: [],
      skipped: [],
    });
    expect(
      (await tryRoles({ role: guest }, { editor: 0, admin: 2 })).found,
    ).toEqual([
      'notes.list: somebody whom `role("editor")` has to refuse hears ok, and should hear notAllowed',
    ]);
  });

  test("has somebody for each thing that it is asked", async () => {
    const refused = { role: guest, 'role("admin")': editor };

    expect((await tryRoles(refused)).found).toEqual([]);
    expect((await tryRoles(refused, { editor: 1, admin: 1 })).found).toEqual([
      'notes.clear: somebody whom `role("admin")` has to refuse hears ok, and should hear notAllowed',
    ]);
  });

  test("is a gap when nobody is refused", async () => {
    expect((await tryRoles(undefined)).skipped).toEqual([
      'notes.list: nobody in this world is refused by `role("editor")`, so nobody has seen that it refuses. Give it somebody in `refused`',
      'notes.clear: nobody in this world is refused by `role("admin")`, so nobody has seen that it refuses. Give it somebody in `refused`',
    ]);
  });

  test("that nobody asks is a mistake", async () => {
    await expect(tryRoles({ roll: guest })).rejects.toThrow(
      "Accord: `refused` names `roll`, and no operation needs it.",
    );
  });
});

test("a query that finds nothing only reads as well", async () => {
  const tree = {
    notes: {
      latest: query({
        input: none,
        output: Quote.nullable(),
        fails: [],
        needs: [signedIn],
      }),
    },
  };

  expect(
    await run(tree, {
      samples: { notes: { latest: () => ({}) } },
      create: () => ({ notes: { latest: async () => null } }),
    }),
  ).toMatchObject({ found: [], skipped: [] });
});

describe("does not mind that", () => {
  test("two moments of one world are the same, and in the next world they are not", async () => {
    const Note = z.object({
      id: z.string(),
      createdAt: z.iso.datetime(),
      readAt: z.iso.datetime(),
    });

    const tree = {
      notes: {
        list: query({
          input: none,
          output: z.array(Note),
          fails: [],
          needs: [signedIn],
        }),
        add: request({
          input: none,
          output: Note,
          fails: [],
          needs: [signedIn, once],
        }),
      },
    };

    const createNote = (createdAt: number, readAt: number) => ({
      id: crypto.randomUUID(),
      createdAt: new Date(createdAt).toISOString(),
      readAt: new Date(readAt).toISOString(),
    });

    let worlds = 0;

    const { found } = await run(tree, {
      samples: { notes: { list: () => ({}), add: () => ({}) } },
      create: () => {
        worlds += 1;

        const notes = [createNote(1000, 1000 + (worlds % 2))];

        return {
          notes: {
            list: async () => notes,
            add: async () => {
              const note = createNote(Date.now(), Date.now());

              notes.push(note);

              return note;
            },
          },
        };
      },
      shared: ["notes.list", "notes.add"],
    });

    expect(found).toEqual([]);
  });
});
