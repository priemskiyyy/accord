---
title: Guards
description: "Who may come in, in which order, and what the work gets from it. With once, limit, version and within."
---

# Guards

A guard is one question that is asked before the work: is somebody signed in, is this folder theirs, have they paid. Its first half is in the contract, and says what it needs and how it refuses. Its second half is on the server.

```ts
import { failure, guard } from "@priemskiyyy/accord";
import { signedIn } from "@/guards";
import { z } from "zod";

export const plan = guard("plan", {
  after: [signedIn],
  takes: z.enum(["free", "pro"]),
  fails: [failure("planNeeded", 402, z.object({ plan: z.string() }))],
});
```

| Field     | What it says                                                                            |
| --------- | --------------------------------------------------------------------------------------- |
| `fails`   | how it refuses. The app hears these from every operation with this guard                |
| `isDoor`  | it decides who comes in at all                                                          |
| `after`   | the guards that have to stand before it. It gets what they gave                         |
| `follows` | the guards that it must not stand before, when they are there                           |
| `reads`   | the part of the input that it needs. An operation without these fields does not compile |
| `takes`   | what an operation tells it: `plan("pro")`                                               |
| `sends`   | what the app sends along with every request, such as its version                        |
| `only`    | `"query"` or `"request"`, when it makes no sense for the other                          |

## The order

`needs` is asked from left to right, and the first one is a door, or `anyone`. A mistake is refused where you write it, with a reason in words:

```ts expect-error=TS2322
import { query } from "@priemskiyyy/accord";
import { mine } from "@/guards";
import { Folder, FolderId } from "@/schemas";
import { z } from "zod";

export default query({
  input: z.object({ id: FolderId }),
  output: Folder,
  fails: [],
  needs: [mine],
});
```

A door is asked before the input is read. So a stranger who sends nonsense hears `signedOut`, and not which field is wrong.

## On the server

```ts
import type { Guards } from "@priemskiyyy/accord/server";
import type { Api } from "@/api/api";
import { createShelf } from "@/server/createShelf";

const shelf = createShelf();

export const mine: Guards<Api>["mine"] = async ({ user, input }, next) => {
  const folder = shelf.folders.get(input.id);

  if (folder?.owner !== user.id) {
    return { status: "folderNotFound" };
  }

  return next({ folder });
};
```

It gets what the guards of `after` have given, here `user`, and `headers`, `options`, `sent`, `input` with what it `reads`, `operation` and `signal`. It ends in one of two ways: `next` with what it gives, or one of its own refusals. Anything else does not compile, and is `broken` when somebody forces it.

What it gives stands in `interface Gives`, as [Getting started](./getting-started.md#the-server) shows. Two guards of one operation that give the same name do not compile.

Say `folderNotFound` for a folder of somebody else as well, and not that it is forbidden. A stranger should not learn that it is there.

## `once`

The app makes a key for each request, and sends the same one when it asks again. The server keeps the answer under it, and gives it again. The client does all of this by itself. A key is any text of up to 255 letters. The client makes a UUID, unless [`createKey`](./client.md#when-it-asks-again) makes another one.

```ts only-types
import * as guards from "@priemskiyyy/accord/guards";
import { signedIn } from "@/guards";

export const once = guards.once({ after: [signedIn] });
export const limit = guards.limit({ after: [signedIn], follows: [once] });
```

- `after` names the guard that says who asks. A key belongs to a person and an operation, so nobody gets the answer of somebody else.
- Only a good answer is kept. After a refusal, people may try again.
- Put `once` before a guard that looks for the thing itself, as in `needs: [signedIn, once, mine]` of a `delete`. When an answer is lost and the app asks again, the folder is gone already, and `mine` would say `folderNotFound` for something that went well.
- The same key with another input is `keyReused`, and one that is still being worked on is `underWay`.
- With [PostgreSQL or D1](./storing.md), the answer is saved in the same transaction as the work. Either both are there or neither is.

## `limit`

`limit("60 per minute")` lets in so many in a `minute`, an `hour` or a `day`, for each person and each operation. The others hear `limited`, with `until` as a time. It follows `once`, so a request that is sent again is not counted again.

## `version`

The app says how old it is, and `atLeast("1.4.0")` on the server refuses an older one with `outdated` and the least version. Put it where an old app must not go on. For everything else, [the lock](./releases.md) keeps old apps working.

## `within`

`within("5s")` answers `tookTooLong` after this time, with `inTime` as its half on the server. It is only for a query: nobody knows whether a write that was given up has happened. The work goes on, and nobody hears its answer any more. With [Effect](./effect.md), it is interrupted.

## `anyone`

Everybody may ask. It has to be said, so that nothing is open by accident.
