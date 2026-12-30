---
title: The client
description: "What a client hears, when it asks again, what it answers in one place, and how it works without React."
---

# The client

`createClient<Api>()` knows the type of the contract, and not the contract itself. A script, a test or another server asks with `createRefs`, which names every operation. An app has its [hooks](./screens.md) for that.

```ts
// src/server/app.ts
import { hono } from "@priemskiyyy/accord/hono";
import { serve } from "@priemskiyyy/accord/server";
import { api } from "@/api/api";
import { createGuards } from "@/server/createGuards";
import { createShelf } from "@/server/createShelf";
import { createWork } from "@/server/createWork";

const shelf = createShelf();

shelf.signUp("ada");

export const app = hono(
  serve(api, { guards: createGuards(shelf), work: createWork(shelf) }),
);
```

```ts
import { createClient, createRefs } from "@priemskiyyy/accord/client";
import { api } from "@/api/api";
import type { Api } from "@/api/api";
import { app } from "@/server/app";

const client = createClient<Api>({
  url: "http://shop.test",
  who: () => "ada",
  headers: () => ({ authorization: "Bearer ada" }),
  guards: { version: { send: () => ({ app: "1.0.0" }) } },
  refused: {
    signedOut: () => {
      throw new Error("Nobody is signed in.");
    },
    outdated: ({ least }) => {
      throw new Error(`Version ${least} is needed.`);
    },
  },
  // Stands for the network here. Leave it out, and it is the `fetch` of the platform.
  fetch: async (url, init) =>
    app.request(url.replace("http://shop.test", ""), init),
});

const { folders } = createRefs(api);

const said = await client.ask(folders.create, { name: "Work" });

if (said.status === "ok") {
  console.log(said.value.name);
}
```

## What it says

`ask` never throws. Every answer has a `status`, and the type has all of them:

| `status`      | What has happened                                                     |
| ------------- | --------------------------------------------------------------------- |
| `"ok"`        | `value` is the output                                                 |
| your failures | those of the operation and of its guards, with their data             |
| `"invalid"`   | `fields` says which field is wrong. Most of the time nothing was sent |
| `"stopped"`   | there is no answer that this app could use. `why` says the reason     |

And `why` is one of these:

| `why`        | What has happened                                                                        |
| ------------ | ---------------------------------------------------------------------------------------- |
| `"offline"`  | no answer came. A write may have been done all the same                                  |
| `"broken"`   | the server has a mistake. `code` is the number in its log                                |
| `"unknown"`  | the server is newer than this app, and said something that the app does not know         |
| `"answered"` | `refused` has done something about it. You only see it when you use `interface Register` |

## When it asks again

No answer, 408, 429 or 5xx without an answer of Accord, and `underWay` are tried up to four times, with longer and longer waits. That is only for a query, for `twice: "harmless"`, and for a request with `once`, which sends the same key each time. Everything else goes out once.

That key is a UUID. `createKey` makes another one, such as an id of [Mint](https://github.com/priemskiyyy/mint): any text of up to 255 letters, and a new one each time it is called.

```ts
import { createClient } from "@priemskiyyy/accord/client";
import type { Api } from "@/api/api";

let writes = 0;

export const client = createClient<Api>({
  url: "https://api.example.com/api",
  createKey: () => {
    writes += 1;

    return `tablet_7:${Date.now()}:${writes}`;
  },
  guards: { version: { send: () => ({ app: "1.4.0" }) } },
  refused: { signedOut: () => {}, outdated: () => {} },
});
```

One try may take 30 seconds. So when a server takes a request and never answers, four tries are two minutes, and the person has heard nothing until then. Show that it is on its way: `isSending` of a write says so.

`patience: "10s"` says something else, as a number and `ms`, `s`, `m`, `h` or `d`, and it holds for `headers` and `send` as well.

An answer like `tookTooLong` with 500 or more leaves it open whether a write was done, so the cache asks again what is there now.

## Who asks

`who` says who uses the app now. The client remembers it for every question: when somebody else has signed in before a try, nothing goes out any more, because with a cookie it would go out as the next person. An answer that comes too late does not act on `refused` either, so nobody is sent to sign in because of the one before.

With a `cache`, `who` is required. Everything in there belongs to one person.

The hooks look at `who` when they are drawn, and with every question that anybody asks. If your session can say when it changes, tell the client, and every screen knows it at once:

```ts
import { createClient } from "@priemskiyyy/accord/client";
import type { Client, ClientOptions } from "@priemskiyyy/accord/client";
import type { Api } from "@/api/api";

type Session = {
  user: { id: string } | null;
  subscribe: (tell: () => void) => () => void;
};

export const createFor = (
  session: Session,
  options: Pick<ClientOptions<Api>, "guards" | "refused">,
): Client =>
  createClient<Api>({
    ...options,
    url: "https://api.example",
    who: () => session.user?.id ?? null,
    watchWho: session.subscribe,
  });
```

## What breaks in the app itself

`headers`, a `send` or `ask` of a guard, and `refused` are your code. When one of them throws, `headers` never comes back, or brings what no header can hold, `report` gets the error, and the console if you give none. `ask` still answers: `stopped` with `why: "broken"` when nothing could be sent, and otherwise what the server has said.

## Answered in one place

No screen should have to think of somebody who is signed out. `refused` does it once, for all operations:

```ts
// src/app/registered.ts
declare module "@priemskiyyy/accord/client" {
  interface Register {
    refused: "signedOut" | "outdated";
  }
}
```

Now `refused` has to have both, and `signedOut` is no longer among the answers that a screen has to match. As with `Gives`, this has to stay an `interface`, so turn `@typescript-eslint/consistent-type-definitions` off for this file.

## Before anything is sent

- `client.check(ref, input)` looks at an input as the server will. It is there for a form.
- `client.refusal(ref)` is what a guard would say now, as far as the app knows. For that, give the guard an `ask`: `plan: { ask: (needed) => user.plan === needed ? undefined : { status: "planNeeded", plan: needed } }`. So a button can say why it does nothing. What `refused` answers in one place is not among it.

Both are for people. The server asks everything again.
