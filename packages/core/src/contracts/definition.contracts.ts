import type { Equal } from "src/contracts/equal.fixture";
import { anyone, failure, guard, open, pages, query, request } from "src/index";
import type { AskOf, FailOf, InputOf, OutputOf, PathOf, Tree } from "src/index";
import {
  api,
  Folder,
  FolderId,
  limit,
  mine,
  once,
  plan,
  signedIn,
  within,
} from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import { json, z } from "zod";

const none = z.object({});
const input = z.object({ id: FolderId });
const output = z.object({});

api satisfies Tree;

// What is right compiles.
query({ input: none, output, fails: [], needs: [anyone] });

request({
  input,
  output,
  fails: [],
  needs: [signedIn, plan("pro"), mine, once, limit("1 per hour")],
});

true satisfies Equal<
  PathOf<Api>,
  | "folders.list"
  | "folders.get"
  | "folders.create"
  | "folders.rename"
  | "folders.delete"
  | "folders.quotes.list"
  | "folders.quotes.add"
  | "widget.get"
>;

// Who comes in, and in which order.

query({
  input: none,
  output,
  fails: [],
  // @ts-expect-error nobody is asked who comes in
  needs: [],
});

query({
  input: none,
  output,
  fails: [],
  // @ts-expect-error `plan` is no door
  needs: [plan("pro")],
});

// Nothing else is wrong here, so it is the door alone that is missing.
const maintenance = guard("maintenance", {});

query({
  input: none,
  output,
  fails: [],
  // @ts-expect-error a guard that is no door comes first
  needs: [maintenance],
});

query({
  input: none,
  output,
  fails: [],
  // @ts-expect-error `plan` needs somebody who is signed in
  needs: [anyone, plan("pro")],
});

query({
  input: none,
  output,
  fails: [],
  // @ts-expect-error the input has no id that `mine` could look at
  needs: [signedIn, mine],
});

query({
  input: z.object({ id: z.number() }),
  output,
  fails: [],
  // @ts-expect-error the id is a number, and `mine` reads a text
  needs: [signedIn, mine],
});

request({
  input: none,
  output,
  fails: [],
  // @ts-expect-error nobody knows whether a write that was given up has happened
  needs: [signedIn, within("5s")],
});

query({
  input: none,
  output,
  fails: [],
  // @ts-expect-error a read needs no `once`
  needs: [signedIn, once],
});

request({
  input: none,
  output,
  fails: [],
  // @ts-expect-error a request that is sent again would be counted again
  needs: [signedIn, limit("1 per hour"), once],
});

query({
  input: none,
  output,
  fails: [],
  // @ts-expect-error the same guard stands there two times
  needs: [signedIn, plan("pro"), plan("pro")],
});

const some = [signedIn, plan("pro")];

query({
  input: none,
  output,
  fails: [],
  // @ts-expect-error a list that was made elsewhere has lost its order
  needs: some,
});

// Guards and their options.

within("500ms");
within("1.5m");

// @ts-expect-error a time without a unit
within("5");

// @ts-expect-error a limit without a time
limit("5");

// @ts-expect-error no such time
limit("5 per week");

// @ts-expect-error no such plan
plan("gold");

guard("early", {
  isDoor: true,
  // @ts-expect-error a stranger could learn something from the input
  reads: input,
});

// Failures.

// @ts-expect-error every answer that is good has this name
failure("ok", 409);

// @ts-expect-error a failure is no good answer
failure("fine", 200);

declare const someName: string;

// @ts-expect-error nobody could match a name that is not known
failure(someName, 409);

// @ts-expect-error the name of the failure would be lost
failure("full", 409, z.object({ status: z.string() }));

// @ts-expect-error a date arrives as a text
failure("later", 409, z.object({ until: z.date() }));

const full = failure("full", 409, z.object({ most: z.number() }));

true satisfies Equal<
  FailOf<typeof full>,
  { status: "full" } & { most: number }
>;

query({
  input,
  output: z.object({ status: z.enum(["draft", "sent"]) }),
  // @ts-expect-error the good answer can be `sent` as well
  fails: [failure("sent", 409)],
  needs: [signedIn],
});

query({
  input,
  output: z.object({ status: z.string() }),
  // @ts-expect-error the good answer can be anything
  fails: [failure("full", 409)],
  needs: [signedIn],
});

query({
  input,
  output: z.object({ status: z.enum(["draft", "sent"]).optional() }),
  // @ts-expect-error the good answer can be `sent`, also when it need not be there
  fails: [failure("sent", 409)],
  needs: [signedIn],
});

query({
  input,
  output: z.object({ status: z.enum(["draft", "sent"]).nullable() }),
  // @ts-expect-error the good answer can be `sent`, also when it may be empty
  fails: [failure("sent", 409)],
  needs: [signedIn],
});

query({
  input,
  output,
  // @ts-expect-error one name, and once with data and once without
  fails: [failure("full", 402), full],
  needs: [signedIn],
});

query({
  input,
  output,
  // @ts-expect-error `mine` says it without data
  fails: [failure("folderNotFound", 404, z.object({ id: z.string() }))],
  needs: [signedIn, mine],
});

// The same failure in both places is one failure.
query({
  input,
  output,
  fails: [failure("folderNotFound", 404)],
  needs: [signedIn, mine],
});

// What is sent.

query({
  // @ts-expect-error a date arrives as a text
  input: z.object({ after: z.date() }),
  output,
  fails: [],
  needs: [signedIn],
});

query({
  // @ts-expect-error the server would read the number that the client has made of it
  input: z.object({ most: z.string().transform(Number) }),
  output,
  fails: [],
  needs: [signedIn],
});

query({
  input: none,
  // @ts-expect-error a date arrives as a text, also inside of a list
  output: z.array(z.object({ made: z.date() })),
  fails: [],
  needs: [signedIn],
});

query({
  // @ts-expect-error an input has fields, so that it can get more of them
  input: z.string(),
  output,
  fails: [],
  needs: [signedIn],
});

query({
  input: none,
  // @ts-expect-error a Map arrives as an empty object
  output: z.object({ names: z.map(z.string(), z.string()) }),
  fails: [],
  needs: [signedIn],
});

query({
  // @ts-expect-error nobody knows what comes along, and it may be no JSON
  input: z.looseObject({ id: FolderId }),
  output,
  fails: [],
  needs: [signedIn],
});

query({
  input: z.object({ id: FolderId }).catchall(json()),
  output: z.object({ more: json() }),
  fails: [],
  needs: [signedIn],
});

/** An `interface` is no `{ [name: string]: Json }` for TypeScript, and arrives as it was sent all the same. */
interface Category {
  name: string;
  children: Category[];
}

const Category: z.ZodType<Category> = z.lazy(() =>
  z.object({ name: z.string(), children: z.array(Category) }),
);

query({
  input: none,
  output: Category,
  fails: [],
  needs: [signedIn],
});

query({
  input: none,
  output: z.object({ tags: z.array(z.string()).readonly() }),
  fails: [],
  needs: [signedIn],
});

// Reads and writes.

query({
  input: none,
  output,
  fails: [],
  needs: [signedIn],
  // @ts-expect-error a read may be sent as often as one likes
  twice: "harmless",
});

request({
  input: none,
  output,
  fails: [],
  needs: [signedIn],
  // @ts-expect-error a write is made of nothing
  from: ["folders"],
});

request({
  input,
  output: Folder,
  fails: [],
  needs: [signedIn],
  // @ts-expect-error a folder has no `key`
  holds: { thing: "folder", as: "one", id: "key" },
});

query({
  input,
  output: Folder,
  fails: [],
  needs: [signedIn],
  // @ts-expect-error a read takes nothing away
  holds: { thing: "folder", as: "gone", id: "id" },
});

query({
  input,
  output: Folder,
  fails: [],
  needs: [signedIn],
  // @ts-expect-error this is one folder and no list
  holds: { thing: "folder", as: "many", id: "id" },
});

request({
  input: Folder,
  output: Folder,
  fails: [],
  needs: [signedIn],
  holds: { thing: "folder", as: "one", id: "id" },
  // @ts-expect-error a name is a text
  soon: ({ id }) => ({ id, name: 1 }),
});

const Todo = z.object({
  id: z.string(),
  color: z.enum(["red", "blue"]),
  isDone: z.literal(true),
  tags: z.array(z.enum(["a", "b"])),
  at: z.tuple([z.number(), z.object({ side: z.literal("left") })]),
});

// Nobody has to write `as const`.
request({
  input,
  output: Todo,
  fails: [],
  needs: [signedIn, mine, once],
  holds: { thing: "todo", as: "one", id: "id" },
  soon: ({ id }) => ({
    id,
    color: "red",
    isDone: true,
    tags: ["a"],
    at: [1, { side: "left" }],
  }),
});

// It may say less at one time than at another.
request({
  input,
  output: Todo,
  fails: [],
  needs: [signedIn, mine, once],
  holds: { thing: "todo", as: "one", id: "id" },
  soon: ({ id }) => {
    if (id === "folder_") {
      return { id };
    }

    return { id, color: "red" };
  },
});

// Each kind of an answer has its own fields.
request({
  input,
  output: z.discriminatedUnion("kind", [
    z.object({ id: z.string(), kind: z.literal("text"), text: z.string() }),
    z.object({ id: z.string(), kind: z.literal("file"), size: z.number() }),
  ]),
  fails: [],
  needs: [signedIn, mine, once],
  holds: { thing: "note", as: "one", id: "id" },
  soon: ({ id }) => ({ id, kind: "file", size: 1 }),
});

request({
  input,
  output: Todo,
  fails: [],
  needs: [signedIn, mine, once],
  holds: { thing: "todo", as: "one", id: "id" },
  // @ts-expect-error nobody knows this color
  soon: ({ id }) => ({ id, color: "green" }),
});

request({
  input,
  output: Todo,
  fails: [],
  needs: [signedIn, mine, once],
  holds: { thing: "todo", as: "one", id: "id" },
  // @ts-expect-error the two places of `at` are the other way round
  soon: ({ id }) => ({ id, at: [{ side: "left" }, 1] }),
});

request({
  input,
  output: Todo,
  fails: [],
  needs: [signedIn, mine, once],
  holds: { thing: "todo", as: "one", id: "id" },
  // @ts-expect-error the answer has no `colour`
  soon: ({ id }) => ({ id, colour: "red" }),
});

pages({
  // @ts-expect-error the cursor is added
  input: z.object({ cursor: z.string() }),
  item: Folder,
  fails: [],
  needs: [signedIn],
});

pages({
  input: none,
  item: Folder,
  fails: [],
  needs: [signedIn],
  // @ts-expect-error a list holds many
  holds: { thing: "folder", as: "one", id: "id" },
});

// What each side sees.

const everything = pages({
  input: none,
  item: Folder,
  fails: [],
  needs: [signedIn],
});

true satisfies Equal<InputOf<typeof everything>, { cursor: string | null }>;

const find = query({
  input: z.object({
    text: z.string().trim(),
    most: z.number().default(10),
    after: z.string().optional(),
    id: z.string().brand<"FolderId">(),
  }),
  output: z.object({ mood: open(["calm", "brave"]) }),
  fails: [],
  needs: [signedIn],
});

type Id = string & z.core.$brand<"FolderId">;

true satisfies Equal<
  InputOf<typeof find>,
  { text: string; most: number; after?: string | undefined; id: Id }
>;
true satisfies Equal<
  AskOf<typeof find>,
  { text: string; after?: string | undefined; id: Id; most?: number }
>;
true satisfies Equal<
  OutputOf<typeof find>,
  { mood: "calm" | "brave" | "unknown" }
>;
true satisfies Equal<
  AskOf<typeof api.folders.quotes.list>,
  { id: string; cursor?: string | null }
>;

// A field with a default may be left out wherever it is, and an id is never a plain text.

const search = query({
  input: z.object({
    filter: z.object({
      size: z.number().default(1),
      folder: z.string().brand<"FolderId">().nullable(),
    }),
    sorts: z.array(
      z.object({ by: z.string(), isUp: z.boolean().default(true) }),
    ),
    by: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("mood"), mood: z.string() }),
      z.object({
        kind: z.literal("text"),
        isWhole: z.boolean().default(false),
      }),
    ]),
  }),
  output: z.object({ mood: z.string() }),
  fails: [],
  needs: [signedIn],
});

true satisfies Equal<
  AskOf<typeof search>,
  {
    filter: { folder: Id | null; size?: number };
    sorts: { by: string; isUp?: boolean }[];
    by: { kind: "mood"; mood: string } | { kind: "text"; isWhole?: boolean };
  }
>;

export const plain: AskOf<typeof search> = {
  // @ts-expect-error a plain text is no id, also further inside
  filter: { folder: "folder_1" },
  sorts: [],
  by: { kind: "text" },
};
