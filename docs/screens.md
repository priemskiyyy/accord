---
title: Screens
description: "The hooks, what the cache does by itself, long lists, and React Native."
---

# Screens

`accord generate` writes one hook for each operation: `useFoldersList`, `useFoldersRename`, `useFoldersQuotesList`. A screen loads the operations that it uses, and no others.

```tsx
import { AccordProvider } from "@priemskiyyy/accord/react";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { createApp } from "@/app/createApp";

const { client, queries } = createApp({
  url: "http://localhost:4600/api",
  who: () => "ada",
  say: (text) => {
    console.log(text);
  },
});

export const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queries}>
    <AccordProvider client={client}>{children}</AccordProvider>
  </QueryClientProvider>
);
```

## Reading

A query gives an answer with a `status`, and `pending` until the first one is there. With `null` instead of an input, nothing is asked.

```tsx
import { useFoldersGet } from "@/api/hooks/useFoldersGet";
import { explain } from "@/app/explain";
import { match } from "ts-pattern";

export const Folder = ({ id }: { id: string | null }) => {
  const folder = useFoldersGet(id === null ? null : { id });

  return match(folder)
    .with({ status: "pending" }, () => <p>Loading.</p>)
    .with({ status: "ok" }, ({ value, isOld, again }) => (
      <h1>
        {value.name}
        {isOld ? <button onClick={again}>This is from before</button> : null}
      </h1>
    ))
    .otherwise((problem) => <p role="alert">{explain(problem)}</p>);
};
```

`isOld` says that asking again brought nothing, and that this is what was there before: there is no network, the server is in trouble, or it was asked too often. A refusal is another matter: whoever may not see it any more does not see it, also when it is still in the cache.

`.otherwise` is short, and hides a failure that somebody adds later. `explain` of the example is one `match` with `.exhaustive()`, so there it does not compile.

## Writing

```tsx
import { useFoldersCreate } from "@/api/hooks/useFoldersCreate";
import { explain } from "@/app/explain";
import { useState } from "react";

export const AddFolder = () => {
  const create = useFoldersCreate();
  const [problem, setProblem] = useState("");

  return (
    <form
      action={async (form) => {
        const said = await create({ name: `${form.get("name")}` });

        setProblem(said.status === "ok" ? "" : explain(said));
      }}
    >
      <input name="name" />
      <button disabled={create.isSending}>Add</button>
      {problem === "" ? null : <p role="alert">{problem}</p>}
    </form>
  );
};
```

`create.check(input)` is for a form, and `create.refusal` for a button that would be refused.

The function stays the same one until something changes that the screen shows: `refusal`, or `isSending` if the screen reads it. So it can stand in the list of an effect. If the same component reads `isSending` too, the effect would run again after every write, and write again. Give it to the effect through `useEffectEvent`:

```tsx
import { useFoldersRename } from "@/api/hooks/useFoldersRename";
import { useEffect, useEffectEvent, useState } from "react";

export const Name = ({ id, name }: { id: string; name: string }) => {
  const rename = useFoldersRename();
  const [text, setText] = useState(name);

  const save = useEffectEvent(async () => {
    await rename({ id, name: text });
  });

  useEffect(() => {
    if (text === name) {
      return undefined;
    }

    const timer = setTimeout(save, 500);

    return () => clearTimeout(timer);
  }, [text, name]);

  return (
    <label>
      {rename.isSending ? "Saving" : "Name"}
      <input value={text} onChange={({ target }) => setText(target.value)} />
    </label>
  );
};
```

## What the cache does by itself

You never write a query key, and never invalidate anything. After a write:

1. A read that is on its way is given up, as it knows nothing of the write.
2. What the write has answered is shown in every list and on every page that `holds` the same thing.
3. What is gone is taken out of the lists.
4. Every query that [may have changed](./contract.md#what-a-write-changes) is asked again.

With `soon`, the second step happens before the answer. Several writes at once lie over each other in the order of the clicks, and when one is refused, only that one goes back. What was not confirmed yet counts as old, so an app that keeps its cache on the disk asks again when it is opened.

Everything in the cache belongs to a person, by `who`. When somebody else signs in, they see nothing of it: at once with [`watchWho`](./client.md#who-asks), and otherwise when something is drawn or asked again. Accord uses the `QueryClient` that you give it, so your own queries can live beside it.

## A new thing in its list

The cache adds nothing to a list by itself: only the server knows where a new thing stands. So it appears with the next answer. On a bad network somebody may look at a list without it, and make it once more.

When you know the place, put it there. The server still has the last word:

```ts
// src/app/createFolder.ts
import type { OutputOf } from "@priemskiyyy/accord";
import type { Client } from "@priemskiyyy/accord/client";
import { createOptions } from "@priemskiyyy/accord/tanstack";
import type { QueryClient } from "@tanstack/react-query";
import { foldersCreate } from "@/api/hooks/useFoldersCreate";
import { foldersList } from "@/api/hooks/useFoldersList";

type Folders = OutputOf<typeof foldersList.operation>;

export const createFolder = async (
  { client, queryClient }: { client: Client; queryClient: QueryClient },
  input: { name: string },
) => {
  // Whose list it is. Somebody else may have signed in when the answer comes.
  const { queryKey } = createOptions(client, foldersList, {});
  const said = await client.ask(foldersCreate, input);

  if (said.status !== "ok") {
    return said;
  }

  queryClient.setQueryData<Folders>(queryKey, (folders) => {
    const isKnown = folders?.some(({ id }) => id === said.value.id);

    return isKnown === false ? [said.value, ...(folders ?? [])] : folders;
  });

  // It is a guess until the server says it as well.
  await queryClient.invalidateQueries({ queryKey, refetchType: "none" });

  return said;
};
```

A list that nobody has opened yet stays empty, and is asked for when somebody does.

## Long lists

A hook of a `pages` operation gives all items that are there as one list:

```tsx
import { useFoldersQuotesList } from "@/api/hooks/useFoldersQuotesList";
import { explain } from "@/app/explain";
import { match } from "ts-pattern";

export const Quotes = ({ id }: { id: string }) => {
  const quotes = useFoldersQuotesList({ id });

  return match(quotes)
    .with({ status: "pending" }, () => <p>Loading.</p>)
    .with({ status: "ok" }, ({ value, more, moreFailed }) => (
      <>
        {value.map((quote) => (
          <p key={quote.id}>{quote.text}</p>
        ))}
        {moreFailed === undefined ? null : <p>{explain(moreFailed)}</p>}
        {more === undefined ? null : <button onClick={more}>More</button>}
      </>
    ))
    .otherwise((problem) => <p role="alert">{explain(problem)}</p>);
};
```

`more` is not there when there is no more, or while a part is on its way. When the list is being asked again at that moment, `more` waits for it. When it fails, the items stay.

## React Native

It is the same client and the same hooks. [`examples/expo`](https://github.com/priemskiyyy/accord/tree/main/examples/expo) shows the shop on a phone. TanStack Query has to be told [when an app is in front and when it is online](https://tanstack.com/query/latest/docs/framework/react/react-native), as on every phone. Without that, nothing is asked again when somebody comes back to the app.

Two things of a phone are easy to miss. `onEndEditing` comes when somebody leaves a field, also without a change. And the key "done" can be pressed twice before the first answer is there, so look at `isSending` before you send.

## Without the hooks

`createOptions(client, ref, input)` and `createPagesOptions` from `/tanstack` give the options for `useQuery`, `useSuspenseQuery` or `queryClient.query`, which older versions call `prefetchQuery`. The first one takes a query, and the second one a list of `pages`. A request has no options, as TanStack Query would send it again whenever it likes. `view` turns what TanStack Query says into an answer with a `status`.
