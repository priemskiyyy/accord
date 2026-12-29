import { createClient, createRefs } from "@priemskiyyy/accord/client";
import { attack, remote, stress, testStore } from "@priemskiyyy/accord/testing";
import type { Force, World } from "@priemskiyyy/accord/testing";
import { d1 } from "src/d1";
import { samples, shelf, TABLES } from "src/testing/createShelf.fixture";
import type { Shelf } from "src/testing/createShelf.fixture";
import type { Reader } from "src/testing/gives.fixture";
import { openWorkerd } from "src/testing/openWorkerd.fixture";
import { afterAll, describe, expect, test } from "vitest";

// The other tests have a D1 that is made of the SQLite of Node, which can lose an answer when it is told to. This one is the D1 of Cloudflare in its own runtime, and nobody can tell it anything.

const { db, send, close } = await openWorkerd();

afterAll(close);

describe("a store on the D1 of Cloudflare", () => {
  testStore({
    test,
    create: async () => {
      await db.batch(
        ["accord_once", "accord_limits", "rows"].map((table) =>
          db.prepare(`delete from ${table}`),
        ),
      );

      return {
        store: d1({ db }),
        other: d1({ db }),
        write: (tx, text) => {
          tx.run(db.prepare("insert into rows (text) values (?1)").bind(text));
        },
        written: async () => {
          const { results } = await db
            .prepare("select text from rows order by text")
            .all<{ text: string }>();

          return results.map(({ text }) => text);
        },
      };
    },
  });
});

describe("an app that runs in workerd", () => {
  const ADDRESS = "https://shelf.example";

  const reset = async () => {
    for (const line of TABLES.trim().split("\n")) {
      await db.prepare(line).run();
    }
  };

  const findFull = async () => {
    const { results } = await db
      .prepare("select owner from books group by owner having count(*) > 5")
      .all<{ owner: string }>();

    return results.map(({ owner }) => `${owner} has more than five books`);
  };

  const create = async (force: Force | null): Promise<World<Reader> | null> => {
    // Nobody can tell it from here to refuse.
    if (force !== null) {
      return null;
    }

    await reset();

    return {
      serve: remote(ADDRESS, { fetch: send }),
      ada: { id: "ada" },
      bob: { id: "bob" },
      headersOf: (person) => {
        if (person === null) {
          return new Headers();
        }

        return new Headers({ authorization: person.id });
      },
    };
  };

  // Hundreds of requests take as long as the machine lets them. After 30 seconds `stress` itself names a request that nobody answers, so the test waits for longer than that.
  test("holds, whatever comes at the same moment", async () => {
    const { found, asked, operations } = await stress(shelf, {
      samples,
      create,
      devices: 16,
      turns: 30,
      check: findFull,
    });

    expect(found).toEqual([]);
    expect(asked).toBeGreaterThan(400);
    expect(operations["books.add"]?.said["full"]).toBeGreaterThan(0);
  }, 60_000);

  test("gives nobody what is not theirs", async () => {
    expect((await attack(shelf, { samples, create })).found).toEqual([]);
  });

  test("a client whose answer was lost asks again, and one book is there", async () => {
    await reset();

    let calls = 0;

    const client = createClient<Shelf>({
      url: ADDRESS,
      who: () => "ada",
      headers: () => ({ authorization: "ada" }),
      refused: {
        signedOut: () => {
          throw new Error("Ada is signed in.");
        },
      },
      fetch: async (url, init) => {
        const answer = await send(url, init);

        calls += 1;

        if (calls === 1) {
          throw new TypeError("The answer was lost.");
        }

        return answer;
      },
    });

    const { books } = createRefs(shelf);
    const said = await client.ask(books.add, { name: "Emma" });

    expect(said).toMatchObject({ status: "ok", value: { name: "Emma" } });
    expect(calls).toBe(2);
    expect(await client.ask(books.list, {})).toMatchObject({
      status: "ok",
      value: [{ name: "Emma" }],
    });
  });
});
