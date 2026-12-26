import { failure, guard } from "@priemskiyyy/accord";
import { isFields } from "@priemskiyyy/accord/tools";
import { Validator } from "@seriousme/openapi-schema-validator";
import { createOpenApi } from "src/generate/createOpenApi";
import { createOperation } from "src/testing/createOperation.fixture";
import { expect, test } from "vitest";
import { z } from "zod";

const Folder = z.object({ id: z.string() }).meta({ id: "Folder" });

const Comment = z.object({
  text: z.string(),
  get answers() {
    return z.array(Comment);
  },
});

const signedIn = guard("signedIn", {
  isDoor: true,
  sends: z.object({ token: z.string() }),
  fails: [
    failure("signedOut", 401),
    failure("blocked", 401, z.object({ until: z.string().optional() })),
  ],
});

const create = () => {
  const text = createOpenApi(
    [
      {
        file: "folders/get.ts",
        path: "folders.get",
        operation: createOperation({ output: Folder, needs: [signedIn] }),
      },
      {
        file: "folders/list.ts",
        path: "folders.list",
        operation: createOperation({ output: z.array(Folder) }),
      },
      {
        file: "folders/quotes/add.ts",
        path: "folders.quotes.add",
        operation: createOperation({
          kind: "request",
          input: z.object({ comment: Comment }),
          output: Comment,
        }),
      },
    ],
    "Shop",
  );

  const document: unknown = JSON.parse(text);

  if (!isFields(document)) {
    throw new Error("It is no document.");
  }

  return { text, document };
};

const findRefs = (text: string) => [
  ...new Set([...text.matchAll(/"\$ref": "([^"]+)"/g)].map(([, ref]) => ref)),
];

const follow = (document: unknown, ref: string) =>
  ref
    .split("/")
    .slice(1)
    .reduce((one, name) => {
      if (!isFields(one)) {
        return undefined;
      }

      return one[name];
    }, document);

test("is a document that others can read", async () => {
  const { document } = create();
  const result = await new Validator().validate(document);

  expect(result.errors).toBeUndefined();
  expect(result.valid).toBe(true);
});

test("every address leads somewhere, also in something that has itself inside", () => {
  const { text, document } = create();
  const refs = findRefs(text);

  expect(refs.length).toBeGreaterThan(1);
  expect(text).not.toContain("$defs");

  for (const ref of refs) {
    expect(follow(document, ref ?? ""), ref).toBeDefined();
  }
});

test("a schema with a name is there once, whoever uses it", () => {
  const { document } = create();

  expect(follow(document, "#/components/schemas/Folder")).toEqual({
    type: "object",
    properties: { id: { type: "string" } },
    required: ["id"],
  });
});

test("the failures with the same status are one entry, and the guards say what they want", () => {
  const { document } = create();

  expect(follow(document, "#/paths")).toMatchObject({
    "/folders/get": {
      post: {
        parameters: [
          {
            name: "accord",
            in: "header",
            content: {
              "application/json": {
                schema: {
                  required: ["signedIn"],
                  properties: { signedIn: { required: ["token"] } },
                },
              },
            },
          },
        ],
        responses: {
          200: { description: "ok" },
          401: {
            description: "signedOut, blocked",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    { properties: { status: { const: "signedOut" } } },
                    {
                      required: ["status"],
                      properties: {
                        status: { const: "blocked" },
                        until: { type: "string" },
                      },
                    },
                  ],
                },
              },
            },
          },
          422: { description: "invalid" },
          500: { description: "broken" },
        },
      },
    },
  });
});
