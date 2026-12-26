import { failure } from "@priemskiyyy/accord";
import { limit, once } from "@priemskiyyy/accord/guards";
import { createDocs } from "src/generate/createDocs";
import { createOperation } from "src/testing/createOperation.fixture";
import { expect, test } from "vitest";
import { z } from "zod";

const describeOne = (parts: Parameters<typeof createOperation>[0]) =>
  createDocs(
    [
      {
        file: "folders/create.ts",
        path: "folders.create",
        operation: createOperation({ kind: "request", ...parts }),
      },
    ],
    "Shop",
  );

test("says what a guard was told, and what its failures bring", () => {
  const text = describeOne({
    needs: [
      once({ after: [] }),
      limit({ after: [], follows: [] })("5 per minute"),
    ],
    fails: [failure("full", 409, z.object({ most: z.int() }))],
  });

  expect(text).toContain('- Needs: `once`, `limit("5 per minute")`\n');
  expect(text).toContain("`full` (409) with `{ most: whole number }`");
  expect(text).toContain("- Sent twice: is done once\n");
});

test("says what happens when it is sent twice", () => {
  expect(describeOne({ twice: "harmless" })).toContain(
    "- Sent twice: does no harm\n",
  );
  expect(describeOne({})).toContain(
    "- Sent twice: happens twice, so the client never repeats it by itself\n",
  );
});
