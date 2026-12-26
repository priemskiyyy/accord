# Accord

**One contract between a server and its apps, that nobody can use wrong without noticing.** You write down what an app may ask, who may ask it, and what comes back. The server, the client, the cache and the hooks follow from it.

- **Who may ask stands in the contract.** Every operation begins with a door, or it does not compile. The work gets the folder, and never an id that nobody has looked at.
- **Only what the contract says leaves the server.** A new column of a table stays where it is.
- **Every answer has a `status`**, and the client never throws. Forget one, and your `match` does not compile.
- **Nothing is done twice** that nobody called safe. `once` keeps the answer in the same transaction as the work.
- **An old app goes on working.** `accord check` compares the contract with the one that people have, and shows a value that would break them.
- **What types cannot see is found by a tool.** `accord attack` asks as a neighbour, `accord stress` asks with many devices at the same moment.

Nothing has been published yet. [Getting started](https://github.com/priemskiyyy/accord/blob/main/docs/getting-started.md) goes from nothing to a screen, and [what it does not do](https://github.com/priemskiyyy/accord/blob/main/docs/limits.md) is worth reading before you decide.

## Say what there is

```ts
// src/contract/folders/rename.ts
import { request } from "@priemskiyyy/accord";
import { mine, signedIn } from "@/guards";
import { Folder, FolderId, Name } from "@/schemas";
import { z } from "zod";

export default request({
  input: z.object({ id: FolderId, name: Name }),
  output: Folder,
  fails: [],
  needs: [signedIn, mine],
  holds: { thing: "folder", as: "one", id: "id", version: "revision" },
  twice: "harmless",
  soon: ({ id, name }) => ({ id, name }),
});
```

`npx accord generate` makes the tree, a hook for each operation, `openapi.json` and a page for people out of it.

## Do it

The guards have asked already, so this is all that is left:

```ts
import type { Work } from "@priemskiyyy/accord/server";
import type { Api } from "@/api/api";

export const rename: Work<Api>["folders"]["rename"] = async (
  { name },
  { folder },
) => ({ ...folder, name, revision: folder.revision + 1 });
```

## Use it

```tsx
import { useFoldersList } from "@/api/hooks/useFoldersList";
import { useFoldersRename } from "@/api/hooks/useFoldersRename";
import { explain } from "@/app/explain";
import { match } from "ts-pattern";

export const Folders = () => {
  const folders = useFoldersList();
  const rename = useFoldersRename();

  return match(folders)
    .with({ status: "pending" }, () => <p>Loading.</p>)
    .with({ status: "ok" }, ({ value }) =>
      value.map(({ id, name }) => (
        <button key={id} onClick={() => rename({ id, name: "New name" })}>
          {name}
        </button>
      )),
    )
    .otherwise((problem) => <p>{explain(problem)}</p>);
};
```

The new name is there at once, in every list and on every page, and the old one comes back when the server refuses. Nobody writes a query key.

## Try to break it

```sh
npx accord attack                  # as a stranger, a neighbour, and twice
npx accord stress --devices 8,32   # many at the same moment, over a bad network
npx accord check                   # against the apps that people have
```

## What is in it

| Import                         | For                                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `@priemskiyyy/accord`          | [the contract](https://github.com/priemskiyyy/accord/blob/main/docs/contract.md): `query`, `request`, `pages`, `guard`, `open` |
| `@priemskiyyy/accord/guards`   | [`once`, `limit`, `version`, `within`](https://github.com/priemskiyyy/accord/blob/main/docs/guards.md)                         |
| `@priemskiyyy/accord/server`   | [the server](https://github.com/priemskiyyy/accord/blob/main/docs/server.md): `serve`, `keep`, `memory`                        |
| `@priemskiyyy/accord/hono`     | HTTP, on Node, Bun, Deno and Workers                                                                                           |
| `@priemskiyyy/accord/effect`   | [the same server with Effect](https://github.com/priemskiyyy/accord/blob/main/docs/effect.md)                                  |
| `@priemskiyyy/accord/client`   | [the client](https://github.com/priemskiyyy/accord/blob/main/docs/client.md)                                                   |
| `@priemskiyyy/accord/tanstack` | the cache, on your TanStack Query                                                                                              |
| `@priemskiyyy/accord/react`    | [the hooks](https://github.com/priemskiyyy/accord/blob/main/docs/screens.md), on the web and in React Native                   |
| `@priemskiyyy/accord/testing`  | [`attack`, `stress` and a mock of the whole API](https://github.com/priemskiyyy/accord/blob/main/docs/testing.md)              |
| `@priemskiyyy/accord/tools`    | for whoever builds a tool on contracts. The command does                                                                       |

| Package                                                                                             | For                                                                                                 |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [`@priemskiyyy/accord`](https://github.com/priemskiyyy/accord/tree/main/packages/core)              | everything above                                                                                    |
| [`@priemskiyyy/accord-cli`](https://github.com/priemskiyyy/accord/tree/main/packages/cli)           | [the command](https://github.com/priemskiyyy/accord/blob/main/docs/command.md)                      |
| [`@priemskiyyy/accord-postgres`](https://github.com/priemskiyyy/accord/tree/main/packages/postgres) | [`once` and `limit` in PostgreSQL](https://github.com/priemskiyyy/accord/blob/main/docs/storing.md) |
| [`@priemskiyyy/accord-d1`](https://github.com/priemskiyyy/accord/tree/main/packages/d1)             | [`once` and `limit` in D1](https://github.com/priemskiyyy/accord/blob/main/docs/storing.md#d1)      |

Zod 4, Hono, Effect, React and TanStack Query are peers. You install the ones that you use, and the contract alone needs only Zod.

## License

MIT
