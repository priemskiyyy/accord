---
title: The server
description: "serve, hono, what a client hears when something breaks, and how to tell the other devices."
---

# The server

`serve` puts a contract, the server's half of the guards and the work together. It knows nothing of HTTP. `hono` does, and gives you a [Hono](https://hono.dev) app that you mount where you like. It runs on Node, Bun, Deno and Cloudflare Workers.

```ts
import { hono } from "@priemskiyyy/accord/hono";
import { serve } from "@priemskiyyy/accord/server";
import type { Guards, Work } from "@priemskiyyy/accord/server";
import { api } from "@/api/api";
import type { Api } from "@/api/api";
import { createGuards } from "@/server/createGuards";
import { createShelf } from "@/server/createShelf";
import { createWork } from "@/server/createWork";
import { Hono } from "hono";

const shelf = createShelf();

const guards: Guards<Api> = createGuards(shelf);
const work: Work<Api> = createWork(shelf);

const server = serve(api, {
  guards,
  work,
  report: (error, { operation }) => {
    const code = crypto.randomUUID();

    console.error(code, operation, error);

    return code;
  },
  changed: ({ path, isGone, given: { user } }) => {
    console.log(`tell the devices of ${user?.id}:`, { path, isGone });
  },
});

export const app = new Hono().route("/api", hono(server));
```

Write `guards` and `work` as constants with their types, as here. Inside of the call, TypeScript knows too little of the contract yet, and the errors point to the wrong place.

## Where everything comes with the request

A Cloudflare Worker gets its database with each request, and not when it starts. Make the server where the request is. With eleven operations, that takes about a tenth of a millisecond (measured on one Linux machine).

```ts
// src/server/worker.ts
import { hono } from "@priemskiyyy/accord/hono";
import { serve } from "@priemskiyyy/accord/server";
import type { Guards, Work } from "@priemskiyyy/accord/server";
import { api } from "@/api/api";
import type { Api } from "@/api/api";
import { createGuards } from "@/server/createGuards";
import { createShelf } from "@/server/createShelf";
import { createWork } from "@/server/createWork";
import { Hono } from "hono";

export const worker = new Hono().all("/api/*", async (context) => {
  // Yours comes out of `env`.
  const shelf = createShelf();

  const guards: Guards<Api> = createGuards(shelf);
  const work: Work<Api> = createWork(shelf);
  const server = serve(api, { guards, work });

  const response = await new Hono()
    .route("/api", hono(server))
    .fetch(context.req.raw);

  // With `newResponse`, the headers of your own middlewares stay.
  return context.newResponse(response.body, response);
});
```

Whatever has to outlive a request, such as `memory()`, must not be made in there. In a Worker, keep it in a database.

## When something breaks

Whatever throws is `broken` for the client, together with the code that `report` gives back. The reason stays with you. Without `report`, it goes to the console.

An answer that does not fit the contract is reported as well: it is a mistake of the server, and none of the app.

## Tell the other devices

`changed` is called after every request that was saved, with `path` and `isGone`. Send exactly these two to the other devices of the same people, over whatever you have: a web socket, Centrifugo, a push. A client there hears it with `client.heard({ path, isGone })`, and asks again what may have changed. The change itself never travels, so nobody gets what they may not see.

When `changed` throws, it is reported, and the client still hears that its request was saved. A change that has to arrive is a job for [Relay](https://github.com/priemskiyyy/relay), written with the `tx` of the work.

## What `hono` refuses

| What comes                                             | What it hears |
| ------------------------------------------------------ | ------------- |
| from a site that is not in `origins`                   | 403           |
| something that is not `application/json`               | 415 `invalid` |
| more than 64 KB. `most` says how much, in bytes        | 413 `invalid` |
| no JSON, or letters that are broken                    | 400 `invalid` |
| `__proto__`, a zero in a text, or 64 levels of nesting | 422 `invalid` |
| an operation that is not there                         | 404 `unknown` |

The size is counted while it arrives, so a header that lies helps nobody. An app that is not a browser sends no `origin`, and is let in. That is no hole: only a browser brings the cookies of somebody else.

Every answer says `cache-control: no-store`, so that no proxy keeps what belongs to one person.
