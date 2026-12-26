import { onlineManager } from "@tanstack/react-query";
import { createRefs } from "src/client";
import { anyone, query } from "src/index";
import { api } from "src/shop/api.fixture";
import { createShopApp } from "src/shop/createShopApp.fixture";
import { quiet, watch, watchPages } from "src/shop/watch.fixture";
import { createOptions } from "src/tanstack";
import { wait } from "src/testing/store/wait";
import { describe, expect, test } from "vitest";
import { z } from "zod";

// Everything here runs on the real TanStack Query, and against the real server over HTTP.

const { folders, widget } = createRefs(api);
const a = { id: "folder_ada" };

type NetworkState = {
  isOff: boolean;
  /** Whether the server gets it only later. */
  delays: (path: string) => boolean;
  /** Whether the server has done it, and nobody hears of it yet. */
  holds: (path: string) => boolean;
  asked: Map<string, number>;
};

/** A network that can be cut, and answers that can be held back. */
const createNetwork = () => {
  const state: NetworkState = {
    isOff: false,
    delays: () => false,
    holds: () => false,
    asked: new Map(),
  };

  let held: (() => void)[] = [];

  const hold = () =>
    new Promise<void>((go) => {
      held = [...held, go];
    });

  return {
    state,
    free: () => {
      for (const go of held) {
        go();
      }

      held = [];
    },
    bend:
      (send: (url: string, init: RequestInit) => Promise<Response>) =>
      async (url: string, init: RequestInit) => {
        const path = new URL(url).pathname;

        state.asked.set(path, (state.asked.get(path) ?? 0) + 1);

        if (state.isOff) {
          throw new TypeError("Network request failed");
        }

        if (state.delays(path)) {
          await hold();
        }

        const answer = await send(url, init);

        if (state.holds(path)) {
          await hold();
        }

        return answer;
      },
  };
};

const open = () => {
  const shop = createShopApp();
  const network = createNetwork();
  const phone = shop.createPhone({ bend: network.bend });

  return { ...shop, network, phone };
};

const createFolder = (id: string, name: string, revision: number) => ({
  id,
  name,
  revision,
});

describe("a write that is shown early", () => {
  test("is there at once, stays, and is right everywhere", async () => {
    const { phone, network } = open();
    const all = await watch(phone, folders.list, {});
    const one = await watch(phone, folders.get, a);
    const count = await watch(phone, widget.get, {});

    expect(one.see()).toEqual({
      status: "ok",
      isOld: false,
      value: createFolder("folder_ada", "First", 1),
    });

    const asking = phone.client.ask(folders.rename, { ...a, name: " New " });

    expect(all.see()).toMatchObject({
      value: [createFolder("folder_ada", "New", 1)],
    });
    expect(one.see()).toMatchObject({
      value: createFolder("folder_ada", "New", 1),
    });
    expect((await asking).status).toBe("ok");
    expect(all.see()).toMatchObject({
      value: [createFolder("folder_ada", "New", 2)],
    });

    await quiet(phone);

    expect(one.see()).toMatchObject({
      value: createFolder("folder_ada", "New", 2),
    });
    expect(count.see()).toMatchObject({ status: "ok" });
    // It says `from: ["folders"]`, and so it is asked again.
    expect(network.state.asked.get("/widget/get")).toBe(2);
  });

  test("is taken back when it is refused", async () => {
    const { phone, world } = open();
    const all = await watch(phone, folders.list, {});

    world.users.set("ada", { id: "ada", plan: "free" });

    expect(phone.client.refusal(folders.rename)).toEqual({
      status: "planNeeded",
      plan: "pro",
    });

    const asking = phone.client.ask(folders.rename, { ...a, name: "New" });

    expect(all.see()).toMatchObject({ value: [{ name: "New" }] });
    expect(await asking).toEqual({ status: "planNeeded", plan: "pro" });
    expect(all.see()).toMatchObject({ value: [{ name: "First" }] });

    await quiet(phone);

    expect(all.see()).toMatchObject({ value: [{ name: "First" }] });
  });

  test("is taken back without a network as well", async () => {
    const { phone, network } = open();
    const all = await watch(phone, folders.list, {});

    network.state.isOff = true;

    expect(
      await phone.client.ask(folders.rename, { ...a, name: "New" }),
    ).toEqual({ status: "stopped", why: "offline", code: null });

    await quiet(phone);

    expect(all.see()).toEqual({
      status: "ok",
      isOld: true,
      value: [createFolder("folder_ada", "First", 1)],
    });
  });

  test("stays when a read lands in the meantime that knows nothing of it", async () => {
    const { phone, network } = open();
    const all = await watch(phone, folders.list, {});

    network.state.delays = (path) => path === "/folders/rename";

    const asking = phone.client.ask(folders.rename, { ...a, name: "New" });

    await phone.queries.refetchQueries({ queryKey: ["accord", "ada"] });

    expect(network.state.asked.get("/folders/list")).toBe(2);
    expect(all.see()).toMatchObject({ value: [{ name: "New", revision: 1 }] });

    network.free();
    await asking;
    await quiet(phone);

    expect(all.see()).toMatchObject({ value: [{ name: "New", revision: 2 }] });
  });

  test("is only taken away, and what another one has changed stays", async () => {
    const { phone, network, world } = open();
    const all = await watch(phone, folders.list, {});

    network.state.holds = (path) => path === "/folders/rename";

    const first = phone.client.ask(folders.rename, { ...a, name: "Two" });

    await wait(2);
    world.users.set("ada", { id: "ada", plan: "free" });

    const second = phone.client.ask(folders.rename, { ...a, name: "Three" });

    expect(all.see()).toMatchObject({ value: [{ name: "Three" }] });

    network.state.holds = () => false;
    await wait(2);
    network.free();

    expect((await second).status).toBe("planNeeded");
    expect((await first).status).toBe("ok");
    await quiet(phone);

    expect(all.see()).toMatchObject({ value: [{ name: "Two", revision: 2 }] });
  });
});

describe("a write", () => {
  test("takes what is gone out of the list, and its page says so", async () => {
    const { phone } = open();
    const all = await watch(phone, folders.list, {});
    const one = await watch(phone, folders.get, a);
    const count = await watch(phone, widget.get, {});
    const quotes = await watchPages(phone, folders.quotes.list, a);

    await phone.client.ask(folders.delete, a);

    expect(all.see()).toMatchObject({ value: [] });
    expect(one.see()).toEqual({ status: "pending" });

    await quiet(phone);

    expect(one.see()).toEqual({ status: "folderNotFound" });
    expect(count.see()).toMatchObject({ value: { folders: 0, quotes: 0 } });
    // It lies below what is gone.
    expect(quotes.see()).toEqual({ status: "folderNotFound" });
  });

  test("gives up a read that began before it", async () => {
    const { phone, network } = open();

    network.state.holds = (path) => path === "/folders/list";

    const watching = watch(phone, folders.list, {});

    await wait(5);
    network.state.holds = () => false;
    await phone.client.ask(folders.delete, a);
    network.free();

    const all = await watching;

    expect(all.see()).toMatchObject({ status: "ok", value: [] });
  });

  test("that is answered late does not bring back an older name", async () => {
    const { phone, network } = open();
    const all = await watch(phone, folders.list, {});

    network.state.holds = (path) => path === "/folders/rename";

    const first = phone.client.ask(folders.rename, { ...a, name: "Two" });

    await wait(5);
    network.state.holds = () => false;
    await phone.client.ask(folders.rename, { ...a, name: "Three" });

    expect(all.see()).toMatchObject({ value: [{ name: "Three" }] });

    network.free();
    await first;

    expect(all.see()).toMatchObject({
      value: [{ name: "Three", revision: 3 }],
    });
  });

  test("whose answer is lost is asked for, because it may have been done", async () => {
    const { phone, network, world } = open();
    const all = await watch(phone, folders.list, {});

    const lose = phone.client.ask(
      folders.delete,
      a,
      // It is sent once, and nobody waits for the answer.
      { signal: AbortSignal.timeout(5) },
    );

    network.state.holds = (path) => path === "/folders/delete";

    expect(await lose).toMatchObject({ status: "stopped", why: "offline" });
    expect(world.folders.has("folder_ada")).toBe(false);

    await quiet(phone);

    expect(all.see()).toMatchObject({ value: [] });
  });

  test("of a list that comes in parts", async () => {
    const { phone, world } = open();

    for (let number = 0; number < 4; number += 1) {
      world.quotes.push({
        id: `quote_${number}`,
        folder: "folder_ada",
        text: `${number}`,
        mood: "calm",
      });
    }

    const quotes = await watchPages(phone, folders.quotes.list, a);

    await quotes.more();

    expect(quotes.see()).toMatchObject({
      value: [{ text: "Hi" }, { text: "0" }, { text: "1" }, { text: "2" }],
    });

    await phone.client.ask(folders.quotes.add, { ...a, text: "Be brave" });
    await quiet(phone);

    expect(quotes.see()).toMatchObject({ value: { length: 4 } });
  });
});

describe("what is there already", () => {
  test("stays without a network, and says that it may be old", async () => {
    const { phone, network } = open();
    const all = await watch(phone, folders.list, {});

    network.state.isOff = true;
    phone.client.heard({ path: "folders.rename", isGone: false });
    await quiet(phone);

    expect(all.see()).toEqual({
      status: "ok",
      isOld: true,
      value: [createFolder("folder_ada", "First", 1)],
    });
  });

  test("belongs to one person", async () => {
    const { phone } = open();

    await watch(phone, folders.list, {});
    phone.state.who = "bob";

    const all = await watch(phone, folders.list, {});

    expect(all.see()).toMatchObject({ value: [{ id: "folder_bob" }] });
    expect(phone.queries.getQueryCache().getAll()).toHaveLength(2);
  });

  test("is never what somebody else was answered", async () => {
    const { phone, network } = open();
    const all = await watch(phone, folders.list, {});

    // The session has changed, and the screen of the one before is still there.
    phone.state.who = "bob";
    await phone.queries.refetchQueries();

    expect(network.state.asked.get("/folders/list")).toBe(1);
    expect(all.see()).toEqual({
      status: "ok",
      isOld: true,
      value: [createFolder("folder_ada", "First", 1)],
    });
  });

  test("is never what somebody else was answered, also when the session changes on the way", async () => {
    const { phone, network } = open();
    const all = await watch(phone, folders.list, {});

    network.state.delays = () => true;

    const asking = phone.queries.refetchQueries();

    await wait(2);
    phone.state.who = "bob";
    network.free();
    await asking;

    expect(all.see()).toMatchObject({ status: "ok", isOld: true });
  });

  test("is asked for without a network, and again when there is one", async () => {
    const { phone, network } = open();

    network.state.isOff = true;
    onlineManager.setOnline(false);

    const all = await watch(phone, folders.list, {});

    // TanStack Query would wait, and the screen would load for ever.
    expect(all.see()).toMatchObject({ status: "stopped", why: "offline" });

    phone.queries.mount();
    network.state.isOff = false;
    onlineManager.setOnline(true);
    await quiet(phone);

    expect(all.see()).toMatchObject({ status: "ok", isOld: false });
    phone.queries.unmount();
  });

  test("is right on another phone a moment later", async () => {
    const { phone, createPhone } = open();
    const other = createPhone({ isListening: true });
    const all = await watch(other, folders.list, {});

    await phone.client.ask(folders.rename, { ...a, name: "New" });
    await quiet(other);

    expect(all.see()).toMatchObject({ value: [{ name: "New" }] });
  });

  test("is not joined by a first read that began before the change", async () => {
    const { phone, createPhone, network } = open();
    const other = createPhone({ bend: network.bend, isListening: true });

    network.state.holds = (path) => path === "/folders/list";

    const watching = watch(other, folders.list, {});

    await wait(5);
    network.state.holds = () => false;
    await phone.client.ask(folders.rename, { ...a, name: "New" });
    network.free();

    expect((await watching).see()).toMatchObject({ value: [{ name: "New" }] });
  });

  test("has one place, whether somebody wrote a default out or not", () => {
    const { phone } = open();

    const find = {
      path: "folders.find",
      operation: query({
        input: z.object({
          text: z.string().trim(),
          most: z.number().default(10),
        }),
        output: z.object({}),
        fails: [],
        needs: [anyone],
      }),
    };

    const [short, long] = [{ text: " New " }, { text: "New", most: 10 }].map(
      (input) => createOptions(phone.client, find, input).queryKey,
    );

    expect(short).toEqual([
      "accord",
      "ada",
      "folders.find",
      "one",
      { text: "New", most: 10 },
    ]);
    expect(long).toEqual(short);
  });
});
