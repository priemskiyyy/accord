import { attack, stress } from "@priemskiyyy/accord/testing";
import { schema } from "src/schema";
import { createFakeD1 } from "src/testing/createFakeD1.fixture";
import {
  createShelf,
  samples,
  shelf,
  TABLES,
} from "src/testing/createShelf.fixture";
import { expect, test } from "vitest";
import { z } from "zod";

const open = ({ isChecked }: { isChecked: boolean }) => {
  const { db, sqlite } = createFakeD1();

  sqlite.exec(schema);

  return {
    create: createShelf(db, () => sqlite.exec(TABLES), { isChecked }),
    findFull: () =>
      sqlite
        .prepare("select owner from books group by owner having count(*) > 5")
        .all()
        .map(
          (row) => `${z.string().parse(row["owner"])} has more than five books`,
        ),
  };
};

const run = ({ isChecked }: { isChecked: boolean }) => {
  const { create, findFull } = open({ isChecked });

  return stress(shelf, {
    samples,
    create,
    devices: 16,
    turns: 60,
    check: async () => findFull(),
  });
};

// Hundreds of requests take as long as the machine lets them. After 30 seconds `stress` itself names a request that nobody answers, so the test waits for longer than that.
test("an app on D1 holds, whatever comes at the same moment", async () => {
  const { found, asked, operations } = await run({ isChecked: true });

  expect(found).toEqual([]);
  expect(asked).toBeGreaterThan(900);
  expect(operations["books.add"]?.said["full"]).toBeGreaterThan(0);
}, 60_000);

test("a rule that nobody looks at again when the batch is saved is found", async () => {
  const { found } = await run({ isChecked: false });

  expect(found).toContain("ada has more than five books");
}, 60_000);

test("nobody gets what is not theirs", async () => {
  const { create } = open({ isChecked: true });

  expect((await attack(shelf, { samples, create })).found).toEqual([]);
});

test("the same request twice at once is answered once, though the work begins again", async () => {
  const { create, findFull } = open({ isChecked: true });
  const { serve, ada, headersOf } = await create(null);
  const key = crypto.randomUUID();

  const all = await Promise.all(
    Array.from({ length: 6 }, () =>
      serve("books.add", {
        headers: headersOf(ada),
        body: { name: "One" },
        sent: { once: { key } },
      }),
    ),
  );

  expect(new Set(all.map(({ http }) => http))).toEqual(new Set([200]));
  expect(new Set(all.map(({ body }) => JSON.stringify(body))).size).toBe(1);
  expect(
    await serve("books.list", { headers: headersOf(ada), body: {}, sent: {} }),
  ).toMatchObject({ body: { value: [{ name: "One" }] } });
  expect(findFull()).toEqual([]);
});
