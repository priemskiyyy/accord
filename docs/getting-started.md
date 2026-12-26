---
title: Getting started
description: "From nothing to a screen: a contract, a server, a client and an attack on all of it."
---

# Getting started

You need Node 22.18 or newer for the command, TypeScript 6 or newer with `strict`, and Zod 4.6.6 or newer. This guide builds a small shop. All of it lies in [`examples/shop`](https://github.com/priemskiyyy/accord/tree/main/examples/shop), and the same contract runs on a phone in [`examples/expo`](https://github.com/priemskiyyy/accord/tree/main/examples/expo).

Nothing has been published yet. Once it is, this installs what the guide uses:

```sh
npm install @priemskiyyy/accord zod hono @hono/node-server react @tanstack/react-query ts-pattern
npm install --save-dev @priemskiyyy/accord-cli typescript
```

The examples write `@/` for `src/`. This is the `tsconfig.json`:

```json
{
  "compilerOptions": {
    "strict": true,
    "target": "es2024",
    "lib": ["es2024", "dom", "dom.iterable"],
    "module": "esnext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "noEmit": true,
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["src", "accord.trial.ts"]
}
```

The command does not read it, so it has to know `@/` as well. This stands in your `package.json`:

```json
{
  "type": "module",
  "accord": { "title": "Shop", "alias": { "@/": "src/" } }
}
```

## What there is

Schemas are ordinary Zod. Use the same schema for the same thing, and never a copy.

```ts
// src/schemas.ts
import { open } from "@priemskiyyy/accord";
import { z } from "zod";

export const FolderId = z.string().startsWith("folder_");

export const Name = z.string().trim().min(1).max(40);

export const Folder = z.object({
  id: FolderId,
  name: z.string(),
  revision: z.int(),
});

export const Quote = z.object({
  id: z.string(),
  text: z.string(),
  mood: open(["calm", "brave"]),
});
```

## Who may ask

A guard has two halves. This one says what it is called, what it reads, and how it refuses. The app knows this half. The other one is on the server.

```ts
// src/guards.ts
import { failure, guard } from "@priemskiyyy/accord";
import * as guards from "@priemskiyyy/accord/guards";
import { FolderId } from "@/schemas";
import { z } from "zod";

export const signedIn = guard("signedIn", {
  isDoor: true,
  fails: [failure("signedOut", 401)],
});

export const mine = guard("mine", {
  after: [signedIn],
  reads: z.object({ id: FolderId }),
  fails: [failure("folderNotFound", 404)],
});

export const once = guards.once({ after: [signedIn] });
export const limit = guards.limit({ after: [signedIn], follows: [once] });
export const { version, within } = guards;
```

`signedIn` is a door. Every operation begins with one, or with `anyone`, and does not compile otherwise.

## What they may ask

One file for each operation. The folder is a part of its name, and says what a write changes: `folders/create.ts` is `folders.create`, and after it everything in `folders` is asked again.

```ts
// src/contract/folders/create.ts
import { failure, request } from "@priemskiyyy/accord";
import { limit, once, signedIn } from "@/guards";
import { Folder, Name } from "@/schemas";
import { z } from "zod";

export default request({
  input: z.object({ name: Name }),
  output: Folder,
  fails: [failure("folderLimit", 409, z.object({ most: z.int() }))],
  needs: [signedIn, once, limit("60 per minute")],
  holds: { thing: "folder", as: "one", id: "id" },
});
```

```ts
// src/contract/folders/list.ts
import { query } from "@priemskiyyy/accord";
import { signedIn, within } from "@/guards";
import { Folder } from "@/schemas";
import { z } from "zod";

export default query({
  input: z.object({}),
  output: z.array(Folder),
  fails: [],
  needs: [signedIn, within("5s")],
  holds: { thing: "folder", as: "many", id: "id" },
});
```

Then let the command read them:

```sh
npx accord generate
```

It writes `src/api`: the tree of all operations, a hook for each one, an `openapi.json` and a page that people can read. Put them into git, and never change them by hand. While you work, `npx accord dev` does it whenever a file changes.

## The server

First say what each guard hands on. It has to be an `interface`, because yours is added to the one of Accord:

```ts
// src/server/gives.ts
export type User = { id: string };

export type FolderRow = {
  id: string;
  name: string;
  revision: number;
  /** Not in the contract, so it never leaves the server. */
  owner: string;
};

export type QuoteRow = {
  id: string;
  folder: string;
  text: string;
  mood: "calm" | "brave";
};

declare module "@priemskiyyy/accord/server" {
  interface Gives {
    signedIn: { user: User };
    mine: { folder: FolderRow };
    once: { tx: null };
  }
}
```

::: warning A rule of ESLint breaks this
`@typescript-eslint/consistent-type-definitions` with `--fix` turns this interface into a type, and then the declaration is an error. Turn the rule off for this one file.
:::

Then the other half of every guard. A guard lets somebody in with `next`, or refuses with one of its own failures, and can do nothing else:

```ts
// src/server/createGuards.ts
import { atLeast, inTime, keep, memory } from "@priemskiyyy/accord/server";
import type { Guards } from "@priemskiyyy/accord/server";
import type { Api } from "@/api/api";
import type { Shelf } from "@/server/createShelf";

export const createGuards = (shelf: Shelf): Guards<Api> => ({
  signedIn: async ({ headers }, next) => {
    const id = headers.get("authorization")?.replace(/^Bearer /, "") ?? "";

    if (!shelf.hasUser(id)) {
      return { status: "signedOut" };
    }

    return next({ user: { id } });
  },
  mine: async ({ user, input }, next) => {
    const folder = shelf.folders.get(input.id);

    if (folder?.owner !== user.id) {
      return { status: "folderNotFound" };
    }

    return next({ folder });
  },
  version: atLeast("1.0.0"),
  within: inTime,
  ...keep({ store: memory(), who: ({ user }) => user.id }),
});
```

`memory` forgets everything when the process ends. [PostgreSQL and D1](./storing.md) remember.

The work gets the input, already checked, and what the guards have given. `shelf` is where the folders are: [a `Map`](https://github.com/priemskiyyy/accord/blob/main/examples/shop/src/server/createShelf.ts) here, and your database later. This is one folder of [the whole work](https://github.com/priemskiyyy/accord/blob/main/examples/shop/src/server/createWork.ts):

```ts
import type { Work } from "@priemskiyyy/accord/server";
import type { Api } from "@/api/api";
import { createShelf } from "@/server/createShelf";

const shelf = createShelf();

const folders: Pick<Work<Api>["folders"], "list" | "create" | "rename"> = {
  list: async (_, { user }) => shelf.listFolders(user),
  create: async ({ name }, { user }) => {
    if (shelf.listFolders(user).length >= 50) {
      return { status: "folderLimit", most: 50 };
    }

    return shelf.addFolder(user, name);
  },
  rename: async ({ name }, { folder }) => {
    // Somebody else may have changed it since `mine` has looked.
    const { revision } = shelf.folders.get(folder.id) ?? folder;
    const after = { ...folder, name, revision: revision + 1 };

    shelf.folders.set(folder.id, after);

    return after;
  },
};

console.log(Object.keys(folders));
```

`rename` never asks whose folder it is. `mine` has done that already, and `folder` is what it found. That was a moment ago, so nothing that you count up comes from it. In a database, write `set revision = revision + 1`.

At last, put it behind HTTP:

```ts
// src/server/app.ts
import { hono } from "@priemskiyyy/accord/hono";
import { serve } from "@priemskiyyy/accord/server";
import { api } from "@/api/api";
import { createGuards } from "@/server/createGuards";
import { createShelf } from "@/server/createShelf";
import { createWork } from "@/server/createWork";
import { Hono } from "hono";

const shelf = createShelf();

shelf.signUp("ada");

const server = serve(api, {
  guards: createGuards(shelf),
  work: createWork(shelf),
});

export const app = new Hono().route(
  "/api",
  hono(server, { origins: ["http://localhost:4601"] }),
);
```

And open it:

```ts only-types
// src/server/main.ts
import { serve as listen } from "@hono/node-server";
import { app } from "@/server/app";

listen({ fetch: app.fetch, port: 4600 });
```

```sh
npx tsx src/server/main.ts
```

Node alone does not know what `@/` is, and says `Cannot find package '@/server'`. [tsx](https://tsx.is) reads it from your `tsconfig.json`, and so do Bun and Vite.

## The app

```ts
import { createClient } from "@priemskiyyy/accord/client";
import { tanstack } from "@priemskiyyy/accord/tanstack";
import { QueryClient } from "@tanstack/react-query";
import type { Api } from "@/api/api";

const queries = new QueryClient();

export const client = createClient<Api>({
  url: "http://localhost:4600/api",
  who: () => "ada",
  headers: () => ({ authorization: "Bearer ada" }),
  guards: { version: { send: () => ({ app: "1.0.0" }) } },
  refused: {
    signedOut: () => {
      console.log("Please sign in again.");
    },
    outdated: ({ least }) => {
      console.log(`Get version ${least}.`);
    },
  },
  cache: tanstack({ client: queries }),
});
```

`import type` is enough for the contract, so nothing of the server and no operation that a page does not use gets into the bundle.

What stands in `refused` is answered here, and no screen has to think of it. Say which ones, so that the types know it too:

```ts
// src/app/registered.ts
declare module "@priemskiyyy/accord/client" {
  interface Register {
    refused: "signedOut" | "outdated";
  }
}

// Without it, this file is no module, and takes the place of Accord's own types.
export {};
```

Now a screen. Every answer has a `status`, and this does not compile when one is forgotten. [`explain`](https://github.com/priemskiyyy/accord/blob/main/examples/shop/src/app/explain.ts) has the words for everything that can go wrong, in one place:

```tsx
import { useFoldersList } from "@/api/hooks/useFoldersList";
import { useFoldersRename } from "@/api/hooks/useFoldersRename";
import { explain } from "@/app/explain";
import "@/app/registered";
import { match } from "ts-pattern";

export const Folders = () => {
  const folders = useFoldersList();
  const rename = useFoldersRename();

  return match(folders)
    .with({ status: "pending" }, () => <p>Loading.</p>)
    .with({ status: "ok" }, ({ value }) => (
      <ul>
        {value.map(({ id, name }) => (
          <li key={id}>
            {name}
            <button onClick={() => rename({ id, name: "New name" })}>
              Rename
            </button>
          </li>
        ))}
      </ul>
    ))
    .with({ status: "tookTooLong" }, explainIt)
    .with({ status: "invalid" }, explainIt)
    .with({ status: "stopped" }, explainIt)
    .exhaustive();
};

const explainIt = (problem: Parameters<typeof explain>[0]) => (
  <p role="alert">{explain(problem)}</p>
);
```

The new name is there at once. When the server refuses, the old one comes back.

## Attack it

You have written a rule about folders. Is it right? Say how to make a small world with two people in it, and one example of each input, in [`accord.trial.ts`](./testing.md#a-trial). Then:

```sh
npx accord attack
npx accord stress --devices 8,32
```

`attack` asks everything as a stranger, as somebody else, twice, and with broken inputs. `stress` lets many devices ask at the same moment over a bad network. Both say in plain words what is wrong.

## Release it

```sh
npx accord release
```

This writes `accord.lock.json`: what the apps that people have expect. From now on `npx accord check` fails when a change would break one of them. Let your CI run it. [Releases](./releases.md) says what counts as a break.
