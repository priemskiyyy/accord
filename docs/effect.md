---
title: Effect
description: "The same server, with guards and work that are effects. What a guard gives is a service."
---

# Effect

`@priemskiyyy/accord/effect` has the same functions as `/server`, for guards and work that are [effects](https://effect.website). The contract and the client do not change, and an app cannot tell the two servers apart.

```ts
// src/server/effects.ts
import { given, keep, refuse, serve } from "@priemskiyyy/accord/effect";
import type { EffectGuards, EffectWork } from "@priemskiyyy/accord/effect";
import { atLeast, inTime } from "@priemskiyyy/accord/effect";
import { memory } from "@priemskiyyy/accord/server";
import { Effect } from "effect";
import { api } from "@/api/api";
import type { Api } from "@/api/api";
import { mine, signedIn } from "@/guards";
import { createShelf } from "@/server/createShelf";

export const shelf = createShelf();

const guards: EffectGuards<Api> = {
  signedIn: ({ headers }, next) => {
    const id = headers.get("authorization")?.replace(/^Bearer /, "") ?? "";

    if (!shelf.hasUser(id)) {
      return refuse({ status: "signedOut" });
    }

    return next({ user: { id } });
  },
  mine: ({ input }, next) =>
    Effect.gen(function* () {
      const { user } = yield* given(signedIn);
      const folder = shelf.folders.get(input.id);

      if (folder?.owner !== user.id) {
        return yield* refuse({ status: "folderNotFound" });
      }

      return yield* next({ folder });
    }),
  version: atLeast("1.0.0"),
  within: inTime,
  ...keep({
    store: memory(),
    who: Effect.map(given(signedIn), ({ user }) => user.id),
  }),
};

const folder = () => Effect.map(given(mine), (gives) => gives.folder);

const work: EffectWork<Api> = {
  folders: {
    list: () =>
      Effect.map(given(signedIn), ({ user }) => shelf.listFolders(user)),
    get: folder,
    create: ({ name }) =>
      Effect.map(given(signedIn), ({ user }) => shelf.addFolder(user, name)),
    rename: ({ name }) =>
      Effect.map(folder(), (before) => ({ ...before, name })),
    delete: folder,
    quotes: {
      list: () => Effect.succeed({ items: [], next: null }),
      add: ({ text }) => Effect.succeed({ id: "quote_1", text, mood: "calm" }),
    },
  },
  widget: { get: () => Effect.succeed({ folders: 1, quotes: 0 }) },
};

export const server = serve(api, { guards, work });
```

- `given(mine)` is what the guard `mine` has given, for the work and for the guards after it. Work that asks for something that none of its guards gives does not compile.
- A failure of the operation is a failure of the effect. The one that you forgot does not compile, and what you did not expect is a defect, and is reported.
- The services that the guards and the work need are the ones that the server needs. `toPromise(server, context)` gives them, and makes a server for `hono` out of it:

```ts
import { toPromise } from "@priemskiyyy/accord/effect";
import { hono } from "@priemskiyyy/accord/hono";
import { server, shelf } from "@/server/effects";

shelf.signUp("ada");

const app = hono(toPromise(server));

const response = await app.request("/widget/get", {
  method: "POST",
  headers: { "content-type": "application/json", authorization: "Bearer ada" },
  body: "{}",
});

console.log(await response.json());
```

## Stopped with the client

When the client goes away, the work is interrupted, and its finalizers run. Work that runs inside of `once` takes its transaction back.

## Tested in the same way

`refuseWith` is there for effects as well, and `attack` and `stress` take the server as `toPromise(server)`. In our own tests, both servers get the same attack, and say the same.
