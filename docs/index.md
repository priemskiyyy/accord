---
title: What Accord is
description: "One contract between a server and its apps, that nobody can use wrong without noticing."
---

# What Accord is

You write down what an app may ask, who may ask it, and what comes back. That is the contract. The server, the client, the cache and the hooks of the screens follow from it.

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

Seven lines say all of this:

- `needs`: only somebody who is signed in may ask, and only the owner of this folder. The work on the server gets the folder, and never an id that nobody has looked at.
- `output`: only these fields leave the server, whatever the row in the database has.
- `holds`: the answer is a folder. So the new name is everywhere in the app at once, in every list and on every page.
- `soon`: it is there before the server has answered, and goes back when the server refuses.
- `twice`: the client may send it again when the network loses it.

## What it takes care of

| What goes wrong elsewhere                        | What happens here                                                                    |
| ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Somebody forgot to ask whether this is my folder | The guard stands in the contract. Without its half, the server does not compile      |
| A new column of a table goes out to everybody    | Only the fields of `output` leave                                                    |
| A lost answer makes somebody pay twice           | `once` keeps the answer together with the work, in one transaction                   |
| A screen shows an old name                       | A write asks again whatever its folder says may have changed                         |
| An error that nobody thought of                  | Every answer has a `status`, and a forgotten one does not compile                    |
| A release breaks the app that people have        | `accord check` compares the contract with the one that is released                   |
| A rule is there, and is wrong                    | [`accord attack`](./testing.md#attack) asks as somebody else, and says what came out |
| Two at the same moment                           | [`accord stress`](./testing.md#stress) asks with many devices, and says what is lost |

## What it is not

It has no GET, no paths with parameters, no batches and no sockets both ways. An operation has a name, an input and an output, and goes over `POST`. For an API that strangers read, write OpenAPI by hand. For your own apps, this is less to get wrong.

It also cannot know whether a rule is the right one. [What it does not do](./limits.md) is a page of its own, and worth reading before you decide.

## Where to go

- [Getting started](./getting-started.md): from nothing to a screen.
- [The contract](./contract.md) and [the guards](./guards.md): everything you can write down.
- [The command](./command.md): what is made for you, and what stops a release.
- [Moving an app](./moving.md) that has an API already.
