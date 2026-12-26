---
title: Moving an app
description: "How an app that has an API already moves to a contract, one domain after the other, while the old apps go on working."
---

# Moving an app that is there already

This page is what we learned when we tried it on a part of a real app: the folders of a phone app, eleven operations, on a Worker with D1.

## Beside, and not instead

Mount the contract under a new path, such as `/api/v2`, and leave the old routes alone. Apps that people have on their phones go on calling them. Move one domain at a time, and take its old routes away when nobody calls them any more.

What both have to agree on stays in one place. When the old API counts how often somebody asks, count with the same counter in your first guard, and nobody gets twice as many by asking both.

## Write down what the old one did

`attack` knows what a contract promises. It does not know what the old routes did beside that: an event in a queue, a cache that is thrown away, a last visit. Read the old route for each operation, and write a test for each of these.

Then ask yourself what `attack` cannot see. Its neighbour is a stranger. If your app has people who may read something and not write it, write that test yourself.

## One copy of Accord in a monorepo

Give the contract a package of its own, and let that package hand out what the app needs:

```ts
// src/client.ts
export { AccordProvider, useAccord } from "@priemskiyyy/accord/react";
export { createClient } from "@priemskiyyy/accord/client";
export { tanstack } from "@priemskiyyy/accord/tanstack";
```

The app imports all of it from there, and never from Accord. With two copies, there are two contexts of React, and a hook says that there is no `AccordProvider` though it is on the screen. The same is true for a second copy of React or TanStack Query, so give both to your test runner only once.

[The command](./command.md) reads the contract with Node. A package of your workspace that is built for a bundler, with imports that have no ending, cannot be read like that. Give it an export that Node can load, and let the contract use that one.

## Old queries that show the same things

For a while, some screens still read from the old API what a new operation changes. Wrap the cache, and no screen has to think of it:

```ts
// src/app/createCache.ts
import type { ClientCache } from "@priemskiyyy/accord/client";
import { tanstack } from "@priemskiyyy/accord/tanstack";
import type { QueryClient } from "@tanstack/react-query";

export const createCache = (client: QueryClient): ClientCache => {
  const cache = tanstack({ client });

  return {
    ...cache,
    begin: (write) => {
      const end = cache.begin(write);

      return (ending) => {
        end(ending);

        // Refused is the only ending in which surely nothing has changed.
        if (ending.kind !== "refused") {
          client
            .invalidateQueries({ queryKey: ["old", "quotes"] })
            .catch(() => undefined);
        }
      };
    },
  };
};
```

`write.ref.path` is the name of the operation. `write.input` is `unknown` here, as it may be any of them. Read it with the schema of the operation you mean: `ref.operation.input.parse(write.input)`.

Both APIs may share one `QueryClient`. The keys of Accord begin with `"accord"`, and never meet yours.

## When the first app with it goes to the store

Run `accord release`, and put `accord.lock.json` into git. Not before: until somebody has the app, everything may still change.
