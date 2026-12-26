import { Faux } from "@priemskiyyy/faux";
import { zod } from "@priemskiyyy/faux-zod";
import { QueryClient } from "@tanstack/react-query";
import { createClient, createRefs } from "src/client";
import { failure, guard, pages, query, request } from "src/index";
import { api, Folder, FolderId, signedIn } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import { pretend } from "src/shop/pretend.fixture";
import "src/shop/registered.fixture";
import { quiet, watch } from "src/shop/watch.fixture";
import { tanstack } from "src/tanstack";
import { createMockApi, createMockClient } from "src/testing";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const faux = new Faux({ read: zod(), from: { Folder } });
const { folders, widget } = createRefs(api);

const create = () => {
  const heard: string[] = [];

  const { client, mock } = createMockClient(api, {
    make: faux.scene().make,
    refused: {
      signedOut: () => {
        heard.push("signedOut");
      },
    },
  });

  return { client, mock, heard };
};

/** The value of an answer, or a break of the test. */
const need = <Value>(
  said: { status: "ok"; value: Value } | { status: string },
) => {
  if ("value" in said) {
    return said.value;
  }

  throw new Error(`It said ${JSON.stringify(said)}`);
};

describe("a whole API without a server", () => {
  test("a list has three things, and each of them is there", async () => {
    const { client } = create();
    const list = need(await client.ask(folders.list, {}));

    expect(list).toHaveLength(3);
    expect(new Set(list.map(({ id }) => id)).size).toBe(3);

    for (const folder of list) {
      expect(need(await client.ask(folders.get, { id: folder.id }))).toEqual(
        folder,
      );
    }

    expect(need(await client.ask(folders.list, {}))).toEqual(list);
  });

  test("a thing that nobody has seen yet has the id that was asked for", async () => {
    const { client } = create();
    const folder = need(await client.ask(folders.get, { id: "folder_9" }));

    expect(folder.id).toBe("folder_9");
    expect(need(await client.ask(folders.list, {}))).toContainEqual(folder);
  });

  test("a write is seen everywhere, and its version grows", async () => {
    const { client } = create();
    const [first] = need(await client.ask(folders.list, {}));
    const { id = "", revision = 0 } = first ?? {};

    const renamed = need(
      await client.ask(folders.rename, { id, name: "Another" }),
    );

    expect(renamed).toEqual({ id, name: "Another", revision: revision + 1 });
    expect(need(await client.ask(folders.get, { id }))).toEqual(renamed);
    expect(need(await client.ask(folders.list, {}))).toContainEqual(renamed);
  });

  test("a new thing is in the list, also when its operation has no `holds`", async () => {
    const { client } = create();
    const before = need(await client.ask(folders.list, {}));
    const made = need(await client.ask(folders.create, { name: "Brand new" }));

    expect(made.name).toBe("Brand new");
    expect(before.map(({ id }) => id)).not.toContain(made.id);
    expect(need(await client.ask(folders.list, {}))).toEqual([...before, made]);
  });

  test("what is gone is gone, and nothing of it is found", async () => {
    const { client } = create();
    const [first] = need(await client.ask(folders.list, {}));
    const id = first?.id ?? "";

    expect(need(await client.ask(folders.delete, { id }))).toEqual({ id });
    expect(need(await client.ask(folders.list, {}))).toHaveLength(2);

    for (const said of [
      await client.ask(folders.get, { id }),
      await client.ask(folders.rename, { id, name: "Back" }),
      await client.ask(folders.quotes.list, { id }),
      await client.ask(folders.quotes.add, { id, text: "Hello" }),
      await client.ask(folders.delete, { id }),
    ]) {
      expect(said).toEqual({ status: "folderNotFound" });
    }
  });

  test("a list that is emptied stays empty", async () => {
    const { client } = create();

    for (const { id } of need(await client.ask(folders.list, {}))) {
      await client.ask(folders.delete, { id });
    }

    expect(need(await client.ask(folders.list, {}))).toEqual([]);
  });

  test("a long list comes in parts, and what is added in one folder is not in another", async () => {
    const { client } = create();
    const list = folders.quotes.list;

    const first = need(await client.ask(list, { id: "folder_1" }));

    const second = need(
      await client.ask(list, { id: "folder_1", cursor: first.next }),
    );

    expect(first.items).toHaveLength(3);
    expect(first.next).not.toBeNull();
    expect(second.next).toBeNull();
    expect(second.items.length).toBeGreaterThan(0);

    const other = need(await client.ask(list, { id: "folder_2" }));
    const own = new Set([...first.items, ...second.items].map(({ id }) => id));

    expect(other.items).toHaveLength(3);
    expect(other.items.filter(({ id }) => own.has(id))).toEqual([]);

    const added = need(
      await client.ask(folders.quotes.add, { id: "folder_1", text: "Mine" }),
    );

    expect(added.text).toBe("Mine");
    expect(added.id).not.toBe("folder_1");

    const after = need(
      await client.ask(list, { id: "folder_1", cursor: first.next }),
    );

    expect(after.items).toEqual([...second.items, added]);
    expect(need(await client.ask(list, { id: "folder_2" }))).toEqual(other);
  });

  test("an answer without a thing stays the same", async () => {
    const { client } = create();
    const first = await client.ask(widget.get, {});

    expect(first.status).toBe("ok");
    expect(await client.ask(widget.get, {})).toEqual(first);
  });

  test("a wrong input is refused as the server would", async () => {
    const { mock } = create();

    const { http, body } = await mock.serve("folders.create", {
      headers: new Headers(),
      body: { name: "" },
      sent: { once: { key: crypto.randomUUID() } },
    });

    expect(http).toBe(422);
    expect(body).toEqual({ status: "invalid", fields: { name: "too_small" } });
  });

  test("the real cache shows a write in the list before anybody has asked again", async () => {
    const queries = new QueryClient();

    const { client } = createMockClient(api, {
      make: faux.scene().make,
      refused: { signedOut: () => {} },
      who: () => "ada",
      cache: tanstack({ client: queries }),
    });

    const screen = await watch({ client, queries }, folders.list, {});
    const [first] = need(await client.ask(folders.list, {}));

    await client.ask(folders.rename, { id: first?.id ?? "", name: "Seen" });
    await quiet({ client, queries });

    expect(JSON.stringify(screen.see())).toContain("Seen");
  });
});

describe("what a test says", () => {
  test("`put` makes a thing that everybody finds", async () => {
    const { client, mock } = create();
    const mineOnly = { id: "folder_7", name: "Lucky", revision: 7 };

    mock.on(folders.get).put(mineOnly);

    expect(need(await client.ask(folders.get, { id: "folder_7" }))).toEqual(
      mineOnly,
    );
    expect(need(await client.ask(folders.list, {}))).toContainEqual(mineOnly);

    mock.on(folders.get).put({ ...mineOnly, name: "Luckier" });

    expect(need(await client.ask(folders.get, { id: "folder_7" })).name).toBe(
      "Luckier",
    );
  });

  test("`put` refuses what the contract does not have", () => {
    const { mock } = create();

    expect(() => {
      mock.on(folders.get).put(pretend({ id: "7" }));
    }).toThrow(
      'Accord: this is no answer of "folders.get": id: invalid_format, name: invalid_type, revision: invalid_type.',
    );

    expect(() => {
      mock.on(folders.quotes.list).put(pretend({ items: [], next: null }));
    }).toThrow('Accord: the answer of "folders.quotes.list" is not one thing.');
  });

  test("every answer of an operation can be had, from the guards as well", async () => {
    const { client, mock, heard } = create();
    const states = mock.on(folders.create).every();

    expect(new Set(Object.keys(states))).toEqual(
      new Set([
        "ok",
        "signedOut",
        "planNeeded",
        "underWay",
        "keyReused",
        "limited",
        "folderLimit",
        "stopped",
      ]),
    );

    for (const said of Object.values(states)) {
      mock.on(folders.create).answer(said);

      const answer = await client.ask(folders.create, { name: "New" });

      if (said.status === "signedOut") {
        expect(answer).toMatchObject({ why: "answered", code: "signedOut" });
      } else {
        expect(answer).toMatchObject(said);
      }
    }

    expect(heard).toEqual(["signedOut"]);

    mock.on(folders.create).answer(null);
    expect((await client.ask(folders.create, { name: "New" })).status).toBe(
      "ok",
    );
  });

  test("the three ways to hear nothing", async () => {
    const { client, mock } = create();

    const whys: ("offline" | "broken" | "unknown")[] = [
      "offline",
      "broken",
      "unknown",
    ];

    for (const why of whys) {
      mock.on(folders.get).answer({ status: "stopped", why });

      expect(await client.ask(folders.get, { id: "folder_1" })).toMatchObject({
        status: "stopped",
        why,
      });
    }

    // Whoever asks without a network hears a server that is down.
    mock.on(folders.get).answer({ status: "stopped", why: "offline" });

    expect(
      await mock.serve("folders.get", {
        headers: new Headers(),
        body: { id: "folder_1" },
        sent: {},
      }),
    ).toEqual({ http: 503, body: { status: "broken", code: "offline" } });
  });

  test("an answer can be decided from the input, and can hold for some times only", async () => {
    const { client, mock } = create();

    mock.on(folders.get).answer(({ id }) => {
      if (id === "folder_1") {
        return { status: "folderNotFound" };
      }

      return null;
    });

    expect((await client.ask(folders.get, { id: "folder_1" })).status).toBe(
      "folderNotFound",
    );
    expect((await client.ask(folders.get, { id: "folder_2" })).status).toBe(
      "ok",
    );

    mock
      .on(folders.rename)
      .answer({ status: "planNeeded", plan: "pro" }, { times: 1 });

    const rename = () =>
      client.ask(folders.rename, { id: "folder_2", name: "Again" });

    expect((await rename()).status).toBe("planNeeded");
    expect((await rename()).status).toBe("ok");
  });

  test("what the operation cannot say is a mistake of the test, at once", () => {
    const { mock } = create();

    expect(() => {
      mock.on(folders.list).answer(pretend({ status: "folderLimit" }));
    }).toThrow(
      'Accord: "folders.list" cannot say "folderLimit". It says: ok, signedOut, tookTooLong, stopped.',
    );

    expect(() => {
      mock.on(folders.create).answer(pretend({ status: "folderLimit" }));
    }).toThrow(
      'Accord: this is no "folderLimit" of "folders.create": most: invalid_type.',
    );

    expect(() => {
      mock
        .on(folders.list)
        .answer({ status: "ok", value: pretend<never>([1]) });
    }).toThrow('Accord: this is no answer of "folders.list": 0: invalid_type.');
  });

  test("a screen can be left waiting", async () => {
    const { client, mock } = create();
    const release = mock.on(folders.list).hold();
    let isHeard = false;

    const asked = client.ask(folders.list, {}).then((said) => {
      isHeard = true;

      return said;
    });

    await client.ask(folders.get, { id: "folder_1" });
    expect(isHeard).toBe(false);

    release();
    expect((await asked).status).toBe("ok");
  });

  test("what a screen waits for may be said while it waits", async () => {
    const { client, mock } = create();
    const release = mock.on(folders.list).hold();
    const asked = client.ask(folders.list, {});

    await expect.poll(() => mock.on(folders.list).asked()).toEqual([{}]);
    mock.on(folders.list).answer({ status: "tookTooLong" }, { times: 1 });
    release();

    expect((await asked).status).toBe("tookTooLong");
    expect((await client.ask(folders.list, {})).status).toBe("ok");
  });

  test("a test can look at what was sent", async () => {
    const { client, mock } = create();

    await client.ask(folders.create, { name: " Cut " });
    await client.ask(folders.quotes.list, { id: "folder_1" });

    expect(mock.on(folders.create).asked()).toEqual([{ name: "Cut" }]);
    expect(mock.on(folders.quotes.list).asked()).toEqual([
      { id: "folder_1", cursor: null },
    ]);
    expect(mock.on(folders.list).asked()).toEqual([]);
  });

  test("`reset` begins again", async () => {
    const { client, mock } = create();

    mock.on(folders.list).answer({ status: "tookTooLong" });
    mock.on(folders.get).hold();
    mock.on(folders.get).put({ id: "folder_7", name: "Lucky", revision: 7 });
    await client.ask(folders.list, {});

    const waiting = client.ask(folders.get, { id: "folder_7" });

    mock.reset();

    await waiting;
    expect(mock.on(folders.list).asked()).toEqual([]);

    const list = need(await client.ask(folders.list, {}));

    expect(list.map(({ name }) => name)).not.toContain("Lucky");
  });

  test("an operation of another contract is a mistake", () => {
    const { mock } = create();

    expect(() => {
      mock.on({ ...folders.get, path: "folders.lost" }).hold();
    }).toThrow('Accord: there is no "folders.lost" in this contract.');
  });
});

test("a write that a bad network sends twice is done once", async () => {
  const mock = createMockApi(api, { make: faux.scene().make });
  let turn = 0;

  const client = createClient<Api>({
    url: "https://api.example/v1/",
    refused: { signedOut: () => {} },
    wait: async () => {},
    fetch: async (url, init) => {
      const answer = await mock.fetch(url, init);

      turn += 1;

      if (turn === 1) {
        throw new TypeError("Nobody heard the answer");
      }

      return answer;
    },
  });

  const made = need(await client.ask(folders.create, { name: "Only one" }));
  const list = need(await client.ask(folders.list, {}));

  expect(turn).toBe(3);
  expect(list.filter(({ name }) => name === "Only one")).toEqual([made]);
  expect(mock.on(folders.create).asked()).toHaveLength(2);
});

test("two at the same moment are one, and a write that was refused may come again", async () => {
  const mock = createMockApi(api, { make: faux.scene().make });
  const key = crypto.randomUUID();

  const send = async () =>
    mock.serve("folders.create", {
      headers: new Headers(),
      body: { name: "Only one" },
      sent: { once: { key } },
    });

  mock
    .on(folders.create)
    .answer({ status: "folderLimit", most: 5 }, { times: 1 });

  expect((await send()).body.status).toBe("folderLimit");

  const [first, second] = await Promise.all([send(), send()]);

  expect(first.body.status).toBe("ok");
  expect(second).toEqual(first);
});

test("what broke once does not stay broken for its key", async () => {
  let isBroken = true;
  const { make } = faux.scene();

  const mock = createMockApi(api, {
    make: (schema, said) => {
      if (isBroken) {
        throw new Error("Nothing to make it of.");
      }

      return make(schema, said);
    },
    report: () => "e1",
  });

  const send = async () =>
    mock.serve("folders.create", {
      headers: new Headers(),
      body: { name: "One" },
      sent: { once: { key: "a4f0c0b0-6c0e-4c46-9d5d-5a4a1b8f2c11" } },
    });

  expect((await send()).body.status).toBe("broken");
  isBroken = false;
  expect((await send()).body.status).toBe("ok");
});

describe("other contracts", () => {
  const NoteId = z.string().startsWith("note_");

  /** A list says less of a thing than the thing itself does. */
  const NoteRow = z.object({ id: NoteId, title: z.string() });

  const Note = NoteRow.extend({
    text: z.string(),
    folder: FolderId,
    isDone: z.boolean(),
    editedAt: z.iso.datetime(),
  });

  const version = guard("version", {
    isDoor: true,
    sends: z.object({ app: z.string() }),
    fails: [failure("outdated", 426)],
  });

  const tree = {
    folder: query({
      input: z.object({ id: FolderId }),
      output: Folder,
      fails: [],
      needs: [version],
      holds: { thing: "folder", as: "one", id: "id" },
    }),
    notes: {
      list: query({
        input: z.object({
          isDone: z.boolean().optional(),
          search: z.string().optional(),
        }),
        output: z.array(NoteRow),
        fails: [],
        needs: [version],
        holds: { thing: "note", as: "many", id: "id" },
      }),
      ofFolder: pages({
        input: z.object({ folder: FolderId.nullable() }),
        item: Note,
        fails: [],
        needs: [version],
        holds: { thing: "note", as: "many", id: "id" },
      }),
      first: query({
        input: z.object({}),
        output: Note,
        fails: [],
        needs: [version],
        holds: { thing: "note", as: "one", id: "id" },
      }),
      get: query({
        input: z.object({ id: NoteId }),
        output: Note,
        fails: [failure("noteNotFound", 404, z.object({ hint: z.string() }))],
        needs: [version],
        holds: { thing: "note", as: "one", id: "id", version: "editedAt" },
      }),
      finish: request({
        input: z.object({ id: NoteId }),
        output: Note,
        fails: [],
        needs: [version],
        holds: { thing: "note", as: "one", id: "id", version: "editedAt" },
        twice: "harmless",
        soon: ({ id }) => ({ id, isDone: true }),
      }),
      move: request({
        input: z.object({ id: NoteId, folder: FolderId }),
        output: Note,
        fails: [],
        needs: [version],
        holds: { thing: "note", as: "one", id: "id" },
      }),
      add: request({
        input: z.object({ folder: FolderId, title: z.string() }),
        output: Note,
        fails: [],
        needs: [version],
      }),
      all: query({
        input: z.object({}),
        output: z.array(Note),
        fails: [],
        needs: [version],
      }),
      words: query({
        input: z.object({ note: NoteId }),
        output: z.array(z.string()),
        fails: [],
        needs: [version],
      }),
      drop: request({
        input: z.object({ note: NoteId }),
        output: Note,
        fails: [],
        needs: [version],
        holds: { thing: "note", as: "gone", id: "id" },
      }),
      tidy: request({
        input: z.object({ title: z.string() }),
        output: z.object({ title: z.string(), count: z.number() }),
        fails: [],
        needs: [version],
      }),
    },
  };

  const { notes } = createRefs(tree);

  const createNotes = () =>
    createMockClient(tree, {
      make: new Faux({ read: zod(), from: { Note, Folder } }).scene().make,
      refused: pretend({}),
    });

  test("what a guard wants to hear is made up as well", async () => {
    const { client } = createNotes();

    expect((await client.ask(notes.list, {})).status).toBe("ok");
  });

  test("a thing has all of its fields, whichever list it came from", async () => {
    const { client } = createNotes();
    const [row] = need(await client.ask(notes.list, {}));
    const note = need(await client.ask(notes.get, { id: row?.id ?? "" }));

    expect(note).toMatchObject(row ?? {});
    expect(need(await client.ask(notes.get, { id: note.id }))).toEqual(note);
    expect(note.text).not.toBe("");
  });

  test("a field of the input that the thing has as well is a filter", async () => {
    const { client } = createNotes();
    const done = need(await client.ask(notes.list, { isDone: true }));
    const open = need(await client.ask(notes.list, { isDone: false }));

    expect(done.length).toBeGreaterThan(2);
    expect(open.length).toBeGreaterThan(2);

    for (const { id } of done) {
      expect(need(await client.ask(notes.get, { id })).isDone).toBe(true);
    }

    // Nobody knows what a search finds.
    expect(
      need(await client.ask(notes.list, { search: "x" })).length,
    ).toBeGreaterThan(2);
  });

  test("things belong to whom the list was asked for", async () => {
    const { client } = createNotes();

    const { items } = need(
      await client.ask(notes.ofFolder, { folder: "folder_5" }),
    );

    expect(new Set(items.map(({ folder }) => folder))).toEqual(
      new Set(["folder_5"]),
    );
  });

  test("what is moved is in the other list, and what is added in one place is there", async () => {
    const { client } = createNotes();
    const list = notes.ofFolder;
    const { items } = need(await client.ask(list, { folder: "folder_1" }));
    const id = items[0]?.id ?? "";

    need(await client.ask(notes.move, { id, folder: "folder_2" }));

    const added = need(
      await client.ask(notes.add, { folder: "folder_2", title: "Here" }),
    );

    expect(added).toMatchObject({ folder: "folder_2", title: "Here" });

    const readAll = async (folder: string) => {
      const all: string[] = [];
      let cursor: string | null = null;

      do {
        const part: { items: { id: string }[]; next: string | null } = need(
          await client.ask(list, { folder, cursor }),
        );

        all.push(...part.items.map((one) => one.id));
        cursor = part.next;
      } while (cursor !== null);

      return all;
    };

    expect(await readAll("folder_1")).not.toContain(id);
    expect(await readAll("folder_2")).toEqual(
      expect.arrayContaining([id, added.id]),
    );

    // A list says what it holds by its schema, when it has no `holds`.
    expect(
      need(await client.ask(notes.all, {})).map((one) => one.id),
    ).toContain(added.id);
  });

  test("an answer that is no thing can still be about one that is gone", async () => {
    const { client } = createNotes();
    const { id } = need(await client.ask(notes.first, {}));
    const words = need(await client.ask(notes.words, { note: id }));

    expect(words.length).toBeGreaterThan(0);
    expect(need(await client.ask(notes.words, { note: id }))).toEqual(words);

    await client.ask(notes.drop, { note: id });

    // The operation has no word for that, so it goes on as if nothing had happened.
    expect((await client.ask(notes.words, { note: id })).status).toBe("ok");
  });

  test("`soon` says what a write does, and a time as version grows as well", async () => {
    const { client } = createNotes();
    const before = need(await client.ask(notes.first, {}));
    const after = need(await client.ask(notes.finish, { id: before.id }));

    expect(after.isDone).toBe(true);
    expect(after.editedAt > before.editedAt).toBe(true);
    expect(need(await client.ask(notes.first, {}))).toEqual(after);
  });

  test("a thing is found by the schema of its id, and a refusal has its data", async () => {
    const { client } = createNotes();
    const { id } = need(await client.ask(notes.first, {}));

    expect(need(await client.ask(notes.drop, { note: id })).id).toBe(id);

    const said = await client.ask(notes.get, { id });

    expect(said.status).toBe("noteNotFound");
    expect("hint" in said).toBe(true);
  });

  test("an answer that holds nothing repeats what was sent", async () => {
    const { client } = createNotes();

    expect(need(await client.ask(notes.tidy, { title: "All" }))).toMatchObject({
      title: "All",
    });
  });

  test("a thing can be one of several kinds, and its other half can be missing at first", async () => {
    const Shape = z.discriminatedUnion("kind", [
      z.object({
        id: z.string(),
        kind: z.literal("circle"),
        size: z.number(),
        etag: z.string(),
      }),
      z.object({
        id: z.string(),
        kind: z.literal("text"),
        text: z.string(),
        etag: z.string(),
      }),
    ]);

    const Row = z.object({ id: z.string(), preview: z.string() });

    const shapes = {
      shapes: {
        list: query({
          input: z.object({}),
          output: z.array(Row),
          fails: [],
          needs: [signedIn],
          holds: { thing: "shape", as: "many", id: "id" },
        }),
        change: request({
          input: z.object({
            id: z.string(),
            kind: z.enum(["circle", "text"]).optional(),
            size: z.number().optional(),
            text: z.string().optional(),
            lost: z.string().optional(),
          }),
          output: Shape,
          fails: [],
          needs: [signedIn],
          holds: { thing: "shape", as: "one", id: "id", version: "etag" },
          twice: "harmless",
        }),
      },
    };

    const refs = createRefs(shapes);
    const reported: unknown[] = [];

    const { client } = createMockClient(shapes, {
      make: new Faux({ read: zod(), from: { Shape } }).scene().make,
      many: 2,
      report: (error) => {
        reported.push(error);

        return "e1";
      },
      refused: { signedOut: () => {} },
    });

    const rows = need(await client.ask(refs.shapes.list, {}));
    const id = rows[0]?.id ?? "";

    expect(rows).toHaveLength(2);

    expect(reported).toEqual([]);

    // Both fields belong together, so neither fits without the other.
    const first = need(
      await client.ask(refs.shapes.change, { id, kind: "text", text: "Hello" }),
    );

    expect(first).toMatchObject({ id, kind: "text", text: "Hello" });

    // What does not fit is left out, and the rest is written.
    const second = need(
      await client.ask(refs.shapes.change, {
        id,
        kind: "circle",
        text: "Bye",
        lost: "x",
      }),
    );

    expect(second).toEqual({
      id,
      kind: "text",
      text: "Bye",
      etag: `${first.etag}1`,
    });

    expect(need(await client.ask(refs.shapes.list, {}))).toEqual(rows);
    expect(reported).toEqual([]);
  });

  test("two addresses that end alike stay two", async () => {
    const read = (kind: string) =>
      query({
        input: z.object({}),
        output: z.object({ kind: z.literal(kind) }),
        fails: [],
        needs: [signedIn],
      });

    const both = {
      notes: { list: read("all") },
      folders: { notes: { list: read("of one folder") } },
    };

    const refs = createRefs(both);

    const { client } = createMockClient(both, {
      make: faux.scene().make,
      refused: { signedOut: () => {} },
    });

    expect([
      need(await client.ask(refs.folders.notes.list, {})),
      need(await client.ask(refs.notes.list, {})),
    ]).toEqual([{ kind: "of one folder" }, { kind: "all" }]);
  });

  test("what is no operation is answered as the server would", async () => {
    const { mock } = create();

    expect(
      await mock.serve("folders.lost", {
        headers: new Headers(),
        body: {},
        sent: {},
      }),
    ).toMatchObject({ http: 404 });

    const response = await mock.fetch("https://mock.accord/nobody", {});

    expect(response.status).toBe(404);

    const wrong = await mock.fetch("https://mock.accord/folders/get", {
      headers: { accord: "{" },
      body: "{",
    });

    expect(wrong.status).toBe(422);
  });

  test("whoever makes values that do not fit hears so", async () => {
    const reported: unknown[] = [];

    const { serve } = createMockApi(api, {
      make: () => ({ id: 1 }),
      report: (error) => {
        reported.push(error);

        return "e1";
      },
    });

    const { body } = await serve("folders.list", {
      headers: new Headers(),
      body: {},
      sent: {},
    });

    expect(body).toEqual({ status: "broken", code: "e1" });
    expect(reported).toMatchObject([
      {
        message:
          'Accord: `make` made a "folder" that does not fit its own schema: id: invalid_type, name: invalid_type, revision: invalid_type.',
      },
    ]);
  });

  test("whoever makes the same id every time hears so", async () => {
    const reported: unknown[] = [];

    const { serve } = createMockApi(
      {
        folders: {
          list: query({
            input: z.object({}),
            output: z.array(Folder),
            fails: [],
            needs: [signedIn],
            holds: { thing: "folder", as: "many", id: "id" },
          }),
        },
      },
      {
        make: () => ({ id: "folder_1", name: "One", revision: 1 }),
        report: (error) => {
          reported.push(error);

          return "e1";
        },
      },
    );

    await serve("folders.list", { headers: new Headers(), body: {}, sent: {} });

    expect(reported).toMatchObject([
      {
        message:
          'Accord: `make` gives every "folder" the same id. Each one needs its own.',
      },
    ]);
  });
});
