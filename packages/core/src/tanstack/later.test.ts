import { dehydrate, hydrate, QueryClient } from "@tanstack/react-query";
import type { DehydratedState } from "@tanstack/react-query";
import { createRefs } from "src/client";
import { anyone, query, request } from "src/index";
import { api } from "src/shop/api.fixture";
import { createShopApp } from "src/shop/createShopApp.fixture";
import { pretend } from "src/shop/pretend.fixture";
import { quiet, watch } from "src/shop/watch.fixture";
import { createOptions, tanstack } from "src/tanstack";
import { wait } from "src/testing/store/wait";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const { folders } = createRefs(api);
const a = { id: "folder_ada" };

/** A phone where the answer to a write can be held back. */
const open = (defaults: { gcTime?: number; staleTime?: number } = {}) => {
  const shop = createShopApp();
  const net = { isOff: false, isHeld: false };
  let held: (() => void)[] = [];

  const queries = new QueryClient({ defaultOptions: { queries: defaults } });

  const { client } = shop.createPhone({
    cache: tanstack({ client: queries }),
    bend: (send) => async (url, init) => {
      if (net.isOff) {
        throw new TypeError("Network request failed");
      }

      const answer = await send(url, init);

      if (net.isHeld && url.endsWith("/rename")) {
        await new Promise<void>((go) => {
          held.push(go);
        });
      }

      return answer;
    },
  });

  return {
    ...shop,
    net,
    phone: { client, queries },
    free: () => {
      net.isHeld = false;

      for (const go of held) {
        go();
      }

      held = [];
    },
  };
};

const later = {
  id: "folder_new",
  name: "Later",
  revision: 1,
  owner: "ada",
  secret: "s3cret",
};

describe("what is shown early", () => {
  test.each([
    ["the app has emptied the cache, as when somebody signs out", {}],
    ["nobody looks at it any more, and it is thrown away", { gcTime: 0 }],
  ])("lies over nothing old when %s", async (_, defaults) => {
    const { phone, net, free, world } = open(defaults);
    const old = await watch(phone, folders.list, {});

    net.isHeld = true;

    const slow = phone.client.ask(folders.rename, { ...a, name: "Two" });

    await wait(2);
    old.stop();
    phone.queries.clear();
    free();
    await slow;

    world.folders.set(later.id, later);

    const all = await watch(phone, folders.list, {});

    net.isHeld = true;

    const next = phone.client.ask(folders.rename, {
      id: later.id,
      name: "Latest",
    });

    expect(all.see()).toMatchObject({
      value: [{ name: "Two" }, { name: "Latest" }],
    });

    // The server has done it, and nothing can be read any more.
    await wait(2);
    net.isOff = true;
    free();
    await next;
    await quiet(phone);
    expect(all.see()).toMatchObject({
      value: [{ name: "Two" }, { name: "Latest" }],
    });
  });

  test("stays when a read that began before it is given up", async () => {
    const { phone, net, free } = open();
    const all = await watch(phone, folders.list, {});

    const reading = phone.queries.refetchQueries();

    net.isHeld = true;

    const asking = phone.client.ask(folders.rename, { ...a, name: "New" });

    expect(all.see()).toMatchObject({ value: [{ name: "New" }] });
    phone.client.heard({ path: "folders.create", isGone: false });
    expect(all.see()).toMatchObject({ value: [{ name: "New" }] });
    free();
    await Promise.all([asking, reading]);
  });

  test("counts as old, so an app that is closed meanwhile asks again when it is opened", async () => {
    const week = { staleTime: 604_800_000 };
    const { phone, net, free, world } = open(week);

    await watch(phone, folders.list, {});
    world.users.set("ada", { id: "ada", plan: "free" });
    net.isHeld = true;

    const asking = phone.client.ask(folders.rename, { ...a, name: "New" });

    const disk = JSON.stringify(dehydrate(phone.queries));

    expect(disk).toContain("New");

    const next = open(week);

    const found: unknown = JSON.parse(disk);

    hydrate(next.phone.queries, pretend<DehydratedState>(found));

    const all = await watch(next.phone, folders.list, {});

    expect(all.see()).toMatchObject({ value: [{ name: "First" }] });

    // The app was closed before it could hear of it.
    free();
    await asking;
  });

  test("stays beside a later change of something else", async () => {
    const Note = z.object({
      id: z.string(),
      text: z.string(),
      color: z.string(),
      revision: z.number(),
    });

    const { notes } = createRefs({
      notes: {
        get: query({
          input: z.object({ id: z.string() }),
          output: Note,
          fails: [],
          needs: [anyone],
          holds: { thing: "note", as: "one", id: "id", version: "revision" },
        }),
        rename: request({
          input: z.object({ id: z.string(), text: z.string() }),
          output: Note,
          fails: [],
          needs: [anyone],
          holds: { thing: "note", as: "one", id: "id", version: "revision" },
          twice: "harmless",
          soon: (one) => one,
        }),
        paint: request({
          input: z.object({ id: z.string(), color: z.string() }),
          output: Note,
          fails: [],
          needs: [anyone],
          holds: { thing: "note", as: "one", id: "id", version: "revision" },
          twice: "harmless",
          soon: (one) => one,
        }),
      },
    });

    const row = { id: "1", text: "Old", color: "red", revision: 1 };

    let arrive = () => {};

    const queries = new QueryClient();

    const { client } = createShopApp().createPhone({
      cache: tanstack({ client: queries }),
      fetch: async (url) => {
        // The server gets the new name later than the new color.
        if (url.endsWith("/rename")) {
          await new Promise<void>((go) => {
            arrive = go;
          });
          row.text = "New";
          row.revision += 1;
        }

        if (url.endsWith("/paint")) {
          row.color = "blue";
          row.revision += 1;
        }

        return Response.json({ status: "ok", value: { ...row } });
      },
    });

    const phone = { client, queries };
    const one = await watch(phone, notes.get, { id: "1" });
    const renaming = client.ask(notes.rename, { id: "1", text: "New" });

    await client.ask(notes.paint, { id: "1", color: "blue" });
    await quiet(phone);

    expect(one.see()).toMatchObject({ value: { text: "New", color: "blue" } });

    arrive();
    await renaming;
    await quiet(phone);

    expect(one.see()).toMatchObject({ value: { text: "New", color: "blue" } });
  });
});

describe("what is there already", () => {
  test("stays when the server has only no time for it", async () => {
    let said: { status: string } | null = null;

    const { client, queries } = createShopApp().createPhone({
      bend: (send) => async (url, init) => {
        if (said === null) {
          return send(url, init);
        }

        return Response.json(said);
      },
    });

    const phone = { client, queries };
    const all = await watch(phone, folders.list, {});

    said = { status: "tookTooLong" };
    await queries.refetchQueries();
    expect(all.see()).toMatchObject({ status: "ok", isOld: true });

    // Without anything to show, it is said.
    queries.clear();

    const none = await watch(phone, folders.list, {});

    expect(none.see()).toEqual({ status: "tookTooLong" });
  });

  test("is asked for again, whatever the app has set for its other queries", () => {
    const { client } = createShopApp().createPhone();

    const queries = new QueryClient({
      defaultOptions: {
        queries: {
          refetchOnMount: false,
          placeholderData: "what somebody else has seen",
        },
      },
    });

    const options = createOptions(client, folders.list, {});

    const { refetchOnMount, placeholderData } =
      queries.defaultQueryOptions(options);

    expect(refetchOnMount).toBe(true);
    expect(placeholderData).toBe(options.placeholderData);
    expect(options.placeholderData()).toBeUndefined();
  });
});
