import { attack, stress } from "@priemskiyyy/accord/testing";
import postgresjs from "postgres";
import {
  board,
  checkBoard,
  createBoard,
  samples,
} from "src/testing/createBoard.fixture";
import type { Mistakes } from "src/testing/createBoard.fixture";
import { openDatabase } from "src/testing/openDatabase.fixture";
import { afterAll, beforeAll, expect, test } from "vitest";

const sql = postgresjs(await openDatabase("stress"), {
  max: 20,
  onnotice: () => {},
});

beforeAll(async () => {
  await sql`select 1`;
});

afterAll(async () => {
  await sql.end();
});

const run = (mistakes: Mistakes) =>
  stress(board, {
    samples,
    create: createBoard(sql, mistakes),
    devices: 16,
    turns: 60,
    check: () => checkBoard(sql),
  });

// Hundreds of requests take as long as the machine lets them. After 30 seconds `stress` itself names a request that nobody answers, so the test waits for longer than that.
test("an app on a real database holds, whatever comes at the same moment", async () => {
  const { found, asked, operations } = await run({});

  expect(found).toEqual([]);
  expect(asked).toBeGreaterThan(900);
  expect(operations["folders.add"]?.said["folderLimit"]).toBeGreaterThan(0);
}, 60_000);

const both: Mistakes = { isLastOneKept: true, isRuleAskedFirst: true };

test("what two requests do to each other is found here, and not by the attack", async () => {
  const { found } = await run(both);

  expect(found.join("\n")).toContain("two answers have the same version of");
  expect(found).toContain("somebody has more than five folders");

  const attacked = await attack(board, {
    samples,
    create: createBoard(sql, both),
  });

  expect(attacked.found).toEqual([]);
}, 60_000);
