---
title: The contract
description: "Operations, failures, what an answer holds, what a write changes, and values that may become more."
---

# The contract

An operation is a file that exports one of three things by default:

| Function  | For                                                                        |
| --------- | -------------------------------------------------------------------------- |
| `query`   | something that is read. The client may ask again as often as it likes      |
| `request` | something that is done. The client sends it once, unless you say otherwise |
| `pages`   | a long list, a part at a time                                              |

Its place is its name: `src/contract/folders/quotes/add.ts` is `folders.quotes.add`, and goes over `POST /folders/quotes/add`. Tests and declarations beside it are left alone. Schemas and guards live outside of the contract folder.

## Input and output

Both are Zod schemas, and both have to be something that JSON can carry. A `Date`, a `Map` or a function does not compile, and an ISO time does:

```ts expect-error=TS2375
import { anyone, query } from "@priemskiyyy/accord";
import { z } from "zod";

export default query({
  input: z.object({}),
  output: z.object({ at: z.date() }),
  fails: [],
  needs: [anyone],
});
```

The server checks the input, and it checks its own output as well. A field that the contract does not have never leaves. An output that does not fit is a mistake of the server, and the client hears `stopped` with a number for your log, and not the reason.

A schema is asked in one go, on the phone as well. One that has to wait, as in `.refine(async () => ...)`, always breaks. What needs the database is a question for a guard or for the work.

## Failures

`failure(code, status)` is something that can go wrong and that somebody can act on. `status` is the one of HTTP, and is there for logs and tools. With a third argument, it brings data along:

```ts
import { failure } from "@priemskiyyy/accord";
import { z } from "zod";

export const folderLimit = failure(
  "folderLimit",
  409,
  z.object({ most: z.int() }),
);
```

The work answers with `{ status: "folderLimit", most: 50 }`, and the app hears exactly that. What nobody can act on is no failure: throw, and `report` hears it.

These codes belong to Accord, and yours has another name: `ok`, `invalid`, `stopped`, `pending`, `broken` and `unknown`.

## What an answer holds

`holds` says which thing is in the answer. The cache needs it to show a write everywhere at once.

```ts only-types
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
});
```

- `thing` is a name of yours. Two operations with the same one speak of the same things.
- `as` is `"one"`, `"many"`, or `"gone"` for a request that takes it away.
- `id` is the field that says which one it is. A field that is not there does not compile.
- `version` is a field that grows with every change. With it, an older answer that comes late never wins against a newer one.

## What a write changes

After a request, the cache asks again:

- every query of its folder, and of the folders above it,
- for `as: "gone"`, also every query below it,
- every query that names the folder in `from`.

So `folders.quotes.add` asks `folders.quotes.list` and `folders.list` again. A query that lies somewhere else and shows folders anyway says so itself:

```ts
// src/contract/widget/get.ts
import { query } from "@priemskiyyy/accord";
import { signedIn } from "@/guards";
import { z } from "zod";

export default query({
  input: z.object({}),
  output: z.object({ folders: z.int(), quotes: z.int() }),
  fails: [],
  needs: [signedIn],
  from: ["folders"],
});
```

There is no other way to say it, and a folder in `from` that does not exist is an error of the command. If you forgot one, [`accord attack`](./testing.md#attack) sees a query that changed and that nobody would ask again.

## Sent twice

A request that the network lost may have happened. The client sends it again only when you said that this is safe:

- `twice: "harmless"`: done twice is the same as done once, such as a new name.
- `once` among the guards: the server [keeps the answer](./guards.md#once) and gives it again.

With neither, the client says `stopped` with `why: "offline"`, and people decide. [`attack`](./testing.md#attack) lists the requests where you said nothing.

## Shown early

`soon` gives what the answer will most likely be, or a part of it. It needs `holds`. It is shown before the server has answered, over whatever the lists have, and goes back when the server refuses. It never gets into an answer of the server.

```ts only-types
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

It changes what is there already. It adds nothing to a list and takes nothing out of one, because only the server knows where a new thing stands.

## Long lists

```ts only-types
import { pages } from "@priemskiyyy/accord";
import { mine, signedIn } from "@/guards";
import { FolderId, Quote } from "@/schemas";
import { z } from "zod";

export default pages({
  input: z.object({ id: FolderId }),
  item: Quote,
  fails: [],
  needs: [signedIn, mine],
  holds: { thing: "quote", as: "many", id: "id" },
});
```

The work also gets `cursor`, which is `null` at first, and answers `{ items, next }`. What a cursor is, only your server knows. `next: null` is the end.

## Values that may become more

People keep an old app for months. When a folder may be `"blue"` tomorrow, the app of today has to survive it:

```ts
import { open } from "@priemskiyyy/accord";

export const Mood = open(["calm", "brave"]);

console.log(Mood.parse("bold")); // "unknown"
```

The type is `"calm" | "brave" | "unknown"`, so every `match` has a case for it from the first day. For a value that never grows, take `z.enum`. The lock tells the two apart.

## What a contract cannot say

- **Who a person is.** `needs: [signedIn, admin]` says that somebody decides. Whether `admin` decides right is in your code, and [a trial with somebody whom it refuses](./testing.md#roles) looks at it.
- **That one field is only for some.** An answer has one schema for everybody. Make two operations, such as `folders.get` and `folders.inspect`, each with its own guards. Then a field that is not for everybody cannot get into the wrong one by mistake.
- **That an id in the input belongs to somebody, when no guard reads it.** It compiles, because Accord cannot know that `folder` in `{ folder: "..." }` is an id of a thing. `attack` puts the id of a neighbour there and says what happens.
