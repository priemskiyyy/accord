import { failure, query, request } from "src/index";
import { serve } from "src/server";
import { signedIn } from "src/shop/api.fixture";
import { stress } from "src/testing";
import { createChance } from "src/testing/createChance";
import { measure } from "src/testing/stress/measure";
import { vary } from "src/testing/stress/vary";
import { expect, test } from "vitest";
import { z } from "zod";

const operation = request({
  input: z.object({
    id: z.string(),
    name: z.string().optional(),
    count: z.number().optional(),
    isDone: z.boolean().optional(),
    kind: z.literal("a").optional(),
    none: z.null().optional(),
  }),
  output: z.object({}),
  fails: [],
  needs: [signedIn],
});

const change = (given: object) =>
  vary(
    operation,
    { id: "1", ...given },
    {
      chance: createChance(1),
      names: ["id"],
    },
  );

test("an input is varied in one place, and still allowed", () => {
  const named = operation.input.parse(change({ name: "a" }));

  expect(named.id).toBe("1");
  expect(named.name).toMatch(/^a \d+$/);

  const counted = operation.input.parse(change({ count: -1 }));

  expect(counted.id).toBe("1");
  expect(counted.count).toBeGreaterThanOrEqual(0);
  expect(change({ isDone: true })).toEqual({ id: "1", isDone: false });
});

test.each([[{}], [{ kind: "a" }], [{ none: null }]])(
  "nothing is made up where nothing else is allowed: %o",
  (given) => {
    expect(change(given)).toEqual({ id: "1", ...given });
  },
);

test("half, most, nearly all, and the longest", () => {
  const times = Array.from({ length: 1000 }, (_, at) => 999 - at);

  expect(measure(times)).toEqual({
    half: 500,
    most: 950,
    nearlyAll: 990,
    longest: 999,
  });
  expect(measure([7])).toEqual({ half: 7, most: 7, nearlyAll: 7, longest: 7 });
  expect(measure([])).toEqual({ half: 0, most: 0, nearlyAll: 0, longest: 0 });
});

test("chance has every number, for every seed", () => {
  for (const seed of [0, 1, -5, 2_147_483_647, 4.5]) {
    const chance = createChance(seed);

    const all = new Set(Array.from({ length: 500 }, () => chance.below(10)));

    expect(all.size).toBe(10);
  }
});

/** Folders that have notes in them, where a folder takes its notes with it. */
const stressFolders = (
  options: { devices?: number; loss?: number; only?: ["notes.add"] } = {},
) => {
  const Folder = z.object({ id: z.string() });
  const Note = z.object({ id: z.string(), folder: z.string() });

  const tree = {
    folders: {
      drop: request({
        input: Folder,
        output: Folder,
        fails: [],
        needs: [signedIn],
        twice: "harmless",
        holds: { thing: "folder", as: "gone", id: "id" },
      }),
    },
    notes: {
      get: query({
        input: z.object({ id: z.string() }),
        output: Note,
        fails: [failure("noteNotFound", 404)],
        needs: [signedIn],
        holds: { thing: "note", as: "one", id: "id" },
      }),
      add: request({
        input: z.object({ folder: z.string() }),
        output: Note,
        fails: [],
        needs: [signedIn],
        holds: { thing: "note", as: "one", id: "id" },
      }),
    },
  };

  return stress(tree, {
    ...options,
    samples: {
      folders: { drop: ({ folder }) => ({ id: folder }) },
      notes: {
        get: ({ note }) => ({ id: note }),
        add: ({ folder }) => ({ folder }),
      },
    },
    create: () => {
      let made = 0;

      const notes = new Map<
        string,
        { id: string; folder: string; owner: string }
      >();

      const createPerson = (id: string) => {
        const folder = `folder_${id}`;
        const note = `note_${id}`;

        notes.set(note, { id: note, folder, owner: id });

        return { id, folder, note };
      };

      return {
        ada: createPerson("ada"),
        bob: createPerson("bob"),
        headersOf: (person) => new Headers({ authorization: person?.id ?? "" }),
        serve: serve(tree, {
          guards: {
            signedIn: async ({ headers }, next) =>
              next({
                user: { id: headers.get("authorization") ?? "", plan: "free" },
              }),
          },
          work: {
            folders: {
              drop: async ({ id }) => {
                for (const note of notes.values()) {
                  if (note.folder === id) {
                    notes.delete(note.id);
                  }
                }

                return { id };
              },
            },
            notes: {
              get: async ({ id }, { user }) => {
                const note = notes.get(id);

                if (note?.owner !== user.id) {
                  return { status: "noteNotFound" };
                }

                return note;
              },
              add: async ({ folder }, { user }) => {
                made += 1;

                const note = { id: `note_${made}`, folder, owner: user.id };

                notes.set(note.id, note);

                return note;
              },
            },
          },
        }),
      };
    },
  });
};

test("what is gone with the folder that it was in is not lost", async () => {
  const { found, operations } = await stressFolders();

  expect(operations["folders.drop"]?.asked).toBeGreaterThan(0);
  expect(found).toEqual([]);
});

test("what is not safe twice is sent once, however bad the network is", async () => {
  const { operations } = await stressFolders({
    devices: 1,
    loss: 0.5,
    only: ["notes.add"],
  });

  const { asked = 0 } = operations["notes.add"] ?? {};

  // It has fifty turns, and about half of them get through.
  expect(asked).toBeGreaterThan(10);
  expect(asked).toBeLessThan(40);
});
