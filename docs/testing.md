---
title: Testing
description: "attack, stress, a trial for the command, a mock of the whole API, and the laws of a store."
---

# Testing

Types say that a rule is there. They do not say that it is right. `@priemskiyyy/accord/testing` has four things for that:

| What               | What it finds                                                                           |
| ------------------ | --------------------------------------------------------------------------------------- |
| `attack`           | somebody gets what is not theirs, a write is done twice, a query that nobody asks again |
| `stress`           | what goes wrong only when many ask at the same moment, and how long it takes            |
| `createMockClient` | nothing by itself. It is the whole API without a server, for the tests of a screen      |
| `testStore`        | whether a store of your own keeps what `once` and `limit` promise                       |

## A trial

`attack` and `stress` need the same three things: a small world with two people in it, one example of each input, and what the app sends along. Write them once, in `accord.trial.ts` beside your `package.json`:

```ts
// accord.trial.ts
import { serve } from "@priemskiyyy/accord/server";
import { createTrial, refuseWith } from "@priemskiyyy/accord/testing";
import type { World } from "@priemskiyyy/accord/testing";
import { api } from "@/api/api";
import { createGuards } from "@/server/createGuards";
import { createShelf } from "@/server/createShelf";
import { createWork } from "@/server/createWork";

type Person = { id: string; folder: string };

export default createTrial(api, {
  create: async (force): Promise<World<Person>> => {
    const shelf = createShelf();
    const guards = refuseWith(createGuards(shelf), force);

    return {
      ada: shelf.signUp("ada"),
      bob: shelf.signUp("bob"),
      headersOf: (person) =>
        new Headers(
          person === null ? {} : { authorization: `Bearer ${person.id}` },
        ),
      serve: serve(api, { guards, work: createWork(shelf) }),
    };
  },
  sends: { version: { app: "1.0.0" } },
  samples: {
    folders: {
      list: () => ({}),
      get: ({ folder }) => ({ id: folder }),
      create: () => ({ name: "New" }),
      rename: ({ folder }) => ({ id: folder, name: "Other" }),
      delete: ({ folder }) => ({ id: folder }),
      quotes: {
        list: ({ folder }) => ({ id: folder }),
        add: ({ folder }) => ({ id: folder, text: "Be brave" }),
      },
    },
    widget: { get: () => ({}) },
  },
});
```

- `create` makes a new world, the same one every time. Only one is open at a time, so it may empty a database for tests first. `close` clears up.
- `samples` are made for the one who asks. An operation without one does not compile, so nothing is forgotten.
- `refuseWith` lets one guard refuse, so that every refusal is seen once.
- Write `create` first and say what it returns. TypeScript reads from the top, and learns there who `folder` belongs to.

- `only: ["folders.get"]` in it leaves everything else out, also for the command. Take it out again.

A database is a better world than a `Map`: many mistakes are only there.

### Roles

Ada and Bob may do everything that the contract has. So nobody would see that `admin` lets everybody in. Give the world somebody whom it has to refuse, under the name of the guard:

```ts
import type { World } from "@priemskiyyy/accord/testing";

type Person = { id: string; folder: string };

export const refused: World<Person>["refused"] = {
  admin: { id: "cy", folder: "folder_cy" },
  // Somebody who may do more than a guest, and still less than this one asks.
  'role("owner")': { id: "dee", folder: "folder_dee" },
};
```

`create` gives `refused` beside `ada` and `bob`. `attack` asks every operation with that guard as this person, and they have to hear the refusal. While a guard that looks at the person has nobody, it stands in `skipped`.

### What belongs to everybody

Ada may see what is Bob's when it is for everybody, such as a list of countries or a page that the whole team writes. Name those operations in `shared`, or `attack` and `stress` call it a leak:

```ts
import type { StressOptions } from "@priemskiyyy/accord/testing";
import type { Api } from "@/api/api";

export const shared: StressOptions<Api, unknown>["shared"] = ["widget.get"];
```

Name as few as you can. For them, nobody looks any more whether a neighbour gets in.

## Attack

```sh
npx accord attack
npx accord attack --only folders.get,folders.rename
```

For every operation, it asks:

- as a stranger, as the other person, and as somebody whom a guard has to refuse,
- with broken inputs, and with an id of the other person in each field of the own input,
- twice at the same moment, with the same key and with none, by one person and by two,
- with every guard refusing, one after the other.

It does every write and looks at which queries say something else afterwards, and whether the contract knows it.

Take the comparison with the owner out of `mine`, and this is a part of what it says about the shop:

```
wrong    folders.get: a neighbour gets in with an id of somebody else
wrong    folders.rename: a neighbour gets in with an id of somebody else
wrong    folders.rename: a neighbour changes what is not theirs, in folders.list
```

In a test, it is the same:

```ts
// src/trial.test.ts
import { expect, test } from "vitest";
import trial from "../accord.trial";

test("nobody gets what is not theirs", async () => {
  const { found, skipped } = await trial.attack();

  expect(found).toEqual([]);
  expect(skipped).toEqual([]);
});
```

`skipped` says what could not be tried, and why: a request without `once` and `twice`, a role that nobody was refused by, a field that is another one each time. Most of it goes away with a word in the contract or a person in the world. Write down what stays, as the test above does with nothing. Then a new gap is seen on the day it comes.

It cannot know a rule that you have never written down, and it asks one thing after the other. For two at the same moment, there is `stress`.

## Stress

```sh
npx accord stress --devices 8,32 --lasts 30s --most 200
```

Many devices ask at the same moment, over a network that loses questions and answers. Half of them are Ada's, and half are Bob's. Each remembers what it heard, and at the end, everything that was said has to fit together:

- a key has one answer, however often it was sent,
- Ada and Bob never see the same thing,
- two different answers never have the same `version`, or a write was lost,
- an older `version` never comes after a newer one,
- what was answered is there at the end, and what is gone stays away,
- nothing breaks, nothing hangs, and no good input is refused.

The ids of the other person are among the questions as well. It also says how long the answers took. `--most 200` makes it fail when 95 of 100 do not come within 200 ms.

### A lost update

This looks right, and `attack` finds nothing:

```ts only-types
import type { Work } from "@priemskiyyy/accord/server";
import type { Api } from "@/api/api";
import type { Sql } from "postgres";

export const createRename =
  (sql: Sql): Work<Api>["folders"]["rename"] =>
  async ({ name }, { folder }) => {
    const [after] = await sql<{ id: string; name: string; revision: number }[]>`
      update folders set name = ${name}, revision = ${folder.revision + 1}
      where id = ${folder.id}
      returning id, name, revision
    `;

    return after ?? folder;
  };
```

The guard has read the revision before, and two devices read the same one. Both write 5, and one of the two names is lost without a word. `stress` says that revision 5 has two answers. `revision = revision + 1` in the database repairs it.

### A rule that is asked too early

"Nobody has two folders with the same name" is asked before the insert. Two at the same moment both hear that the name is free. This rule is yours, so you say it, in `check`. It gets the world that was open, and asks it like anybody else:

```ts
import type { StressOptions } from "@priemskiyyy/accord/testing";
import type { Api } from "@/api/api";
import { Folder } from "@/schemas";
import { z } from "zod";

type Person = { id: string; folder: string };

export const check: StressOptions<Api, Person>["check"] = async ({
  ada,
  headersOf,
  serve,
}) => {
  const { body } = await serve("folders.list", {
    headers: headersOf(ada),
    body: {},
    sent: { version: { app: "1.0.0" } },
  });

  const names = z
    .array(Folder)
    .parse(body["value"])
    .map(({ name }) => name);

  return names
    .filter((name, at) => names.indexOf(name) !== at)
    .map((name) => `Ada has two folders with the name ${name}`);
};
```

A unique constraint in the database repairs it, and nothing else does.

`check` looks once, when everybody is done. What was wrong for a moment and is right again, such as a balance below nothing, it does not see. Let the database refuse that, or write it down in the world while it happens and look at the notes.

### The same again

The same `--seed` asks the same questions. In which order they arrive is up to the server, so a mistake that needs a certain moment may not come back at once. Give it more `--turns`. For a rule that can only break once in a world, such as the last free place, more turns do not help: run it several times.

## Over real HTTP

`remote(url)` is a server that runs somewhere else. With it, a trial goes through your real HTTP, your real sessions and your real proxy:

```ts only-types
import { remote } from "@priemskiyyy/accord/testing";

export const server = remote("http://localhost:4600/api");
```

It really writes, and it really deletes. Only give it a place that is there for tests. The trial of [`examples/shop`](https://github.com/priemskiyyy/accord/blob/main/examples/shop/accord.trial.ts) opens the shop on a free port for each world.

## A mock of the whole API

A test of a screen should not write down what a server would say. `createMockClient` knows it from the contract. With [Faux](https://github.com/priemskiyyy/faux) it makes values that your schemas allow:

```ts
import { createRefs } from "@priemskiyyy/accord/client";
import { createMockClient } from "@priemskiyyy/accord/testing";
import { Faux } from "@priemskiyyy/faux";
import { zod } from "@priemskiyyy/faux-zod";
import { expect, test } from "vitest";
import { api } from "@/api/api";

const faux = new Faux({ read: zod() });
const { folders } = createRefs(api);

test("a folder that is renamed has its new name everywhere", async () => {
  const { client } = createMockClient(api, {
    make: faux.scene().make,
    refused: { signedOut: () => {}, outdated: () => {} },
  });

  const list = await client.ask(folders.list, {});
  const [first] = list.status === "ok" ? list.value : [];

  await client.ask(folders.rename, { id: first?.id ?? "", name: "New" });

  expect(await client.ask(folders.list, {})).toMatchObject({
    status: "ok",
    value: [{ name: "New" }, {}, {}],
  });
});

test("somebody has too many folders", async () => {
  const { client, mock } = createMockClient(api, {
    make: faux.scene().make,
    refused: { signedOut: () => {}, outdated: () => {} },
  });

  mock.on(folders.create).answer({ status: "folderLimit", most: 50 });

  expect(await client.ask(folders.create, { name: "Work" })).toEqual({
    status: "folderLimit",
    most: 50,
  });
});
```

It is the real client, so a test goes through everything that is there in the app but for the network. What was made is in the lists, what was changed is changed everywhere, and what is gone is gone. It has one world for everybody: whoever asks sees the same folders.

For the test of a screen, give it the cache that the app has. Without one, nothing is kept, nothing is asked again, and `soon` shows nothing:

```ts
import { createMockClient } from "@priemskiyyy/accord/testing";
import { tanstack } from "@priemskiyyy/accord/tanstack";
import { Faux } from "@priemskiyyy/faux";
import { zod } from "@priemskiyyy/faux-zod";
import { QueryClient } from "@tanstack/react-query";
import { api } from "@/api/api";

const faux = new Faux({ read: zod() });

export const { client, mock } = createMockClient(api, {
  make: faux.scene().make,
  who: () => "ada",
  cache: tanstack({ client: new QueryClient() }),
  refused: { signedOut: () => {}, outdated: () => {} },
});
```

| On `mock.on(ref)`                    | What it does                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `answer(said, { times })`            | says this from now on, or so many times and then what `make` gives. What it cannot say does not compile |
| `answer({ status: "stopped", why })` | the network is gone, the server is broken, or it is newer than the app                                  |
| `put(thing)`                         | there is this thing now                                                                                 |
| `hold()`                             | lets everybody wait, until you call what comes back. What `answer` says in between, they hear           |
| `asked()`                            | what was sent                                                                                           |
| `every()`                            | one example of everything that it can say. A story for each is a loop                                   |

`createMockApi` is the same without a client. Put it behind `hono`, and a phone or a prototype runs against it.

## The laws of a store

[Storing](./storing.md#a-store-of-your-own) shows `testStore`.
