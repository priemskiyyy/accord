import { readCodes } from "src/store/readCodes";
import { expect, test } from "vitest";

test.each([
  ["pg and postgres.js", { code: "55P03" }, ["55P03"]],
  [
    "Bun, which has a code of its own",
    { code: "ERR_POSTGRES_SERVER_ERROR", errno: "55P03" },
    ["ERR_POSTGRES_SERVER_ERROR", "55P03"],
  ],
  ["Drizzle", { cause: { code: "40001" } }, ["40001"]],
  ["Node, whose numbers are none", { errno: -111 }, []],
  ["a text", "55P03", []],
  ["nothing", null, []],
])("the codes of %s", (_, error, codes) => {
  expect(readCodes(error)).toEqual(codes);
});
