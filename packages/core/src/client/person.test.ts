import { createRefs } from "src/client";
import { failure, request } from "src/index";
import { api, signedIn } from "src/shop/api.fixture";
import { createShopApp } from "src/shop/createShopApp.fixture";
import { wait } from "src/testing/store/wait";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const { folders } = createRefs(api);
const offline = { status: "stopped", why: "offline", code: null };

/** A phone whose session is a cookie: every try goes out as whoever is signed in at that moment. */
const openWithCookie = (
  onTry: (turn: number, jar: { who: string }) => boolean,
) => {
  const shop = createShopApp();
  const jar = { who: "ada" };
  const sentBy: string[] = [];

  const { client } = shop.createPhone({
    headers: () => ({}),
    who: () => jar.who,
    fetch: async (url, init) => {
      sentBy.push(jar.who);

      const isLost = onTry(sentBy.length, jar);

      if (isLost) {
        throw new TypeError("Network request failed");
      }

      const headers = new Headers(init.headers);

      headers.set("authorization", jar.who);

      return shop.send(url, { ...init, headers });
    },
  });

  return { ...shop, client, jar, sentBy };
};

describe("somebody else has signed in meanwhile", () => {
  test("nothing is sent again as the next person", async () => {
    const { client, sentBy, world } = openWithCookie((_, jar) => {
      jar.who = "bob";

      return true;
    });

    expect(await client.ask(folders.create, { name: "Ada's plan" })).toEqual(
      offline,
    );
    expect(sentBy).toEqual(["ada"]);
    expect(
      [...world.folders.values()].filter(({ name }) => name === "Ada's plan"),
    ).toEqual([]);
  });

  test("nothing leaves when it happened before the first try", async () => {
    const { client, state } = createShopApp().createPhone({
      headers: async () => {
        state.who = "bob";

        return { authorization: "ada" };
      },
      fetch: async () => {
        throw new Error("nobody should come here");
      },
    });

    expect(await client.ask(folders.list, {})).toEqual(offline);
  });

  test("a refusal of the one before does not send the next one to sign in", async () => {
    const shop = createShopApp();

    shop.world.users.delete("ada");

    const { client, state } = shop.createPhone({
      bend: (send) => async (url, init) => {
        const answer = await send(url, init);

        state.who = "bob";

        return answer;
      },
    });

    expect(await client.ask(folders.list, {})).toEqual({
      status: "stopped",
      why: "answered",
      code: "signedOut",
    });
    expect(shop.heard).toEqual([]);
  });

  test("everybody who listens hears it, as soon as the client knows", async () => {
    const { client, state } = createShopApp().createPhone();
    const seen: (string | null)[] = [];

    const stop = client.watchWho(() => {
      seen.push(client.who());
    });

    client.who();
    state.who = "bob";
    client.who();
    client.who();

    // Not in the middle of it: a screen may be drawn at this moment.
    expect(seen).toEqual([]);
    await wait(0);
    expect(seen).toEqual(["bob"]);

    stop();
    state.who = null;
    client.who();
    await wait(0);
    expect(seen).toEqual(["bob"]);
  });

  test("a session that says so is heard at once", () => {
    const listeners = new Set<() => void>();

    const { client } = createShopApp().createPhone({
      watchWho: (tell) => {
        listeners.add(tell);

        return () => listeners.delete(tell);
      },
    });

    let heard = 0;

    const stop = client.watchWho(() => {
      heard += 1;
    });

    for (const tell of listeners) {
      tell();
    }

    expect(heard).toBe(1);
    stop();
    expect(listeners.size).toBe(0);
  });
});

test("nothing leaves when whoever asks is gone already", async () => {
  let sent = 0;

  const { client } = createShopApp().createPhone({
    fetch: async () => {
      sent += 1;

      return Response.json({ status: "ok", value: { id: "folder_ada" } });
    },
  });

  const said = await client.ask(
    folders.delete,
    { id: "folder_ada" },
    { signal: AbortSignal.abort() },
  );

  expect(said).toEqual(offline);
  expect(sent).toBe(0);
});

test("a header of the app may be written with capital letters", async () => {
  const { client } = createShopApp().createPhone({
    headers: () => ({
      Authorization: "ada",
      "Content-Type": "application/json",
    }),
  });

  expect(await client.ask(folders.list, {})).toMatchObject({ status: "ok" });
});

test("a failure of the server itself leaves it open whether it was done", async () => {
  const pay = {
    path: "pay",
    operation: request({
      input: z.object({}),
      output: z.object({}),
      fails: [failure("bankIsAway", 502), failure("noMoney", 402)],
      needs: [signedIn],
    }),
  };

  const endings: unknown[] = [];
  let code = "bankIsAway";

  const { client } = createShopApp().createPhone({
    cache: {
      heard: () => {},
      begin: () => (ending) => {
        endings.push(ending.kind);
      },
    },
    fetch: async () => Response.json({ status: code }, { status: 400 }),
  });

  expect(await client.ask(pay, {})).toEqual({ status: "bankIsAway" });
  code = "noMoney";
  expect(await client.ask(pay, {})).toEqual({ status: "noMoney" });
  expect(endings).toEqual(["lost", "refused"]);
});
