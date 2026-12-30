import { createRefs } from "src/client";
import { createClient } from "src/client/createClient";
import { version } from "src/guards";
import { failure, guard, query } from "src/index";
import { api } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import { createShopApp } from "src/shop/createShopApp.fixture";
import { wait } from "src/testing/store/wait";
import { afterEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";

const { folders } = createRefs(api);
const a = { id: "folder_ada" };

type Send = (url: string, init: RequestInit) => Promise<Response>;

/** A server that says whatever a test wants, and remembers what it was asked. */
const answerWith = (...answers: (() => Response | Promise<Response>)[]) => {
  const asked: { url: string; init: RequestInit }[] = [];

  const fetch: Send = async (url, init) => {
    const answer = answers[asked.length] ?? answers.at(-1);

    asked.push({ url, init });

    if (answer === undefined) {
      throw new TypeError("Network request failed");
    }

    return answer();
  };

  return { asked, fetch };
};

const say =
  (body: unknown, http = 200) =>
  () =>
    new Response(JSON.stringify(body), { status: http });

const refuseToAnswer = () => {
  throw new TypeError("Network request failed");
};

const list = say({ status: "ok", value: [] });

const createPlain = (
  options: Partial<Parameters<typeof createClient<Api>>[0]> = {},
) =>
  createClient<Api>({
    url: "https://api.example/",
    who: () => null,
    wait: async () => {},
    report: () => {},
    guards: {},
    refused: { signedOut: () => {} },
    ...options,
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("what is sent", () => {
  test("goes to the place of the operation, with everything that every try needs", async () => {
    const { asked, fetch } = answerWith(list);

    const client = createPlain({
      fetch,
      headers: async () => ({ authorization: "Bearer 1" }),
    });

    expect(
      await client.ask(folders.quotes.list, { ...a, cursor: null }),
    ).toEqual({
      status: "stopped",
      why: "unknown",
      code: "answer",
    });
    expect(asked).toMatchObject([
      {
        url: "https://api.example/folders/quotes/list",
        init: {
          method: "POST",
          credentials: "include",
          body: JSON.stringify({ ...a, cursor: null }),
        },
      },
    ]);
    expect([...new Headers(asked[0]?.init.headers)]).toEqual([
      ["accord", "{}"],
      ["authorization", "Bearer 1"],
      ["content-type", "application/json"],
    ]);
  });

  test("is checked before, and nothing that is wrong leaves", async () => {
    const { asked, fetch } = answerWith(list);
    const client = createPlain({ fetch });

    expect(await client.ask(folders.create, { name: "" })).toEqual({
      status: "invalid",
      fields: { name: "too_small" },
    });
    expect(client.check(folders.create, { name: " New " })).toEqual({
      status: "ok",
      value: { name: "New" },
    });
    expect(asked).toEqual([]);
  });

  test("has the same key each time it is sent, and another one for another write", async () => {
    const made = say({
      status: "ok",
      value: { id: "folder_1", name: "New", revision: 1 },
    });

    const { asked, fetch } = answerWith(refuseToAnswer, refuseToAnswer, made);
    const client = createPlain({ fetch });

    expect((await client.ask(folders.create, { name: "New" })).status).toBe(
      "ok",
    );
    await client.ask(folders.create, { name: "New" });

    const keys = asked.map(({ init }) =>
      new Headers(init.headers).get("accord"),
    );

    expect(keys).toHaveLength(4);
    expect(new Set(keys.slice(0, 3)).size).toBe(1);
    expect(keys[3]).not.toBe(keys[0]);
  });

  test("has the key that the app makes, and the same one each time it is sent", async () => {
    const made = say({
      status: "ok",
      value: { id: "folder_1", name: "New", revision: 1 },
    });

    const { asked, fetch } = answerWith(refuseToAnswer, made);
    let count = 0;

    const client = createPlain({
      fetch,
      createKey: () => {
        count += 1;

        return `write_${count}`;
      },
    });

    await client.ask(folders.create, { name: "New" });
    await client.ask(folders.create, { name: "New" });

    const keys = asked.map(({ init }) =>
      new Headers(init.headers).get("accord"),
    );

    expect(keys).toEqual(
      ["write_1", "write_1", "write_2"].map((key) =>
        JSON.stringify({ once: { key } }),
      ),
    );
  });

  test("goes nowhere when the app has no key", async () => {
    const { asked, fetch } = answerWith(list);
    const report = vi.fn();
    const error = new Error("No ids today.");

    const client = createPlain({
      fetch,
      report,
      createKey: () => {
        throw error;
      },
    });

    expect(await client.ask(folders.create, { name: "New" })).toEqual({
      status: "stopped",
      why: "broken",
      code: null,
    });
    expect(report).toHaveBeenCalledWith(error, { operation: "folders.create" });
    expect(asked).toEqual([]);
  });

  test("carries what the guards want to hear", async () => {
    const door = guard("door", {
      isDoor: true,
      sends: z.object({ name: z.string() }),
      fails: [failure("signedOut", 401)],
    });

    const get = query({
      input: z.object({}),
      output: z.array(z.string()),
      fails: [],
      needs: [door, version],
    });

    const { asked, fetch } = answerWith(list);

    const client = createClient<{ get: typeof get }>({
      url: "",
      fetch,
      refused: { signedOut: () => {} },
      guards: {
        door: { send: async () => ({ name: "Жук" }) },
        version: { send: () => ({ app: "1.4.0" }) },
      },
    });

    expect(await client.ask({ path: "get", operation: get }, {})).toEqual({
      status: "ok",
      value: [],
    });
    expect(
      JSON.parse(new Headers(asked[0]?.init.headers).get("accord") ?? ""),
    ).toEqual({ door: { name: "Жук" }, version: { app: "1.4.0" } });
  });

  test("uses the fetch of the platform when there is no other", async () => {
    const fetch = vi.fn(async () => list());

    vi.stubGlobal("fetch", fetch);

    const client = createClient<Api>({
      url: "/api",
      refused: { signedOut: () => {} },
    });

    expect(await client.ask(folders.list, {})).toEqual({
      status: "ok",
      value: [],
    });
    expect(fetch).toHaveBeenCalledWith("/api/folders/list", expect.anything());
    expect(client.who()).toBe(null);
    expect(() => {
      client.heard({ path: "folders.rename", isGone: false });
    }).not.toThrow();
  });
});

describe("what does not arrive", () => {
  test("is sent again, and a folder is made once", async () => {
    let lost = 2;
    const { world, createPhone } = createShopApp();

    const { client } = createPhone({
      bend: (send) => async (url, init) => {
        const answer = await send(url, init);

        if (lost > 0) {
          lost -= 1;
          throw new TypeError("Network request failed");
        }

        return answer;
      },
    });

    expect(await client.ask(folders.create, { name: "Once" })).toMatchObject({
      status: "ok",
      value: { name: "Once" },
    });
    expect(
      [...world.folders.values()].filter(({ name }) => name === "Once"),
    ).toHaveLength(1);
  });

  test("is sent once when nobody has called it safe", async () => {
    const { asked, fetch } = answerWith(refuseToAnswer);
    const client = createPlain({ fetch });
    const offline = { status: "stopped", why: "offline", code: null };

    expect(await client.ask(folders.delete, a)).toEqual(offline);
    expect(asked).toHaveLength(1);
    expect(await client.ask(folders.list, {})).toEqual(offline);
    expect(asked).toHaveLength(5);
  });

  test.each([
    [500, 4],
    [503, 4],
    [429, 4],
    [408, 4],
    [404, 1],
    [200, 1],
  ])(
    "may come from somebody in between: %i is asked %i times",
    async (http, times) => {
      const { asked, fetch } = answerWith(
        () => new Response("<h1>Hello</h1>", { status: http }),
      );

      expect(await createPlain({ fetch }).ask(folders.list, {})).toEqual({
        status: "stopped",
        why: "broken",
        code: null,
      });
      expect(asked).toHaveLength(times);
    },
  );

  test("is no answer when it is JSON without a status", async () => {
    const { fetch } = answerWith(say({ message: "Not found" }, 404));

    expect(await createPlain({ fetch }).ask(folders.list, {})).toEqual({
      status: "stopped",
      why: "broken",
      code: null,
    });
  });

  test("is given up when the patience is over, also when the body never ends", async () => {
    vi.useFakeTimers();

    const { asked, fetch } = answerWith(
      () => new Response(new ReadableStream({ start: () => {} })),
    );

    const asking = createPlain({ fetch, patience: "2s" }).ask(
      folders.delete,
      a,
    );

    await vi.advanceTimersByTimeAsync(1_999);
    expect(asked[0]?.init.signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(await asking).toMatchObject({ status: "stopped", why: "offline" });
    expect(asked[0]?.init.signal?.aborted).toBe(true);
  });

  test("is given up when whoever asked has gone away, and not asked again", async () => {
    const { asked, fetch } = answerWith(() => new Promise<Response>(() => {}));

    const going = new AbortController();
    const client = createPlain({ fetch });
    const asking = client.ask(folders.list, {}, { signal: going.signal });

    await wait(1);
    going.abort();

    expect(await asking).toMatchObject({ status: "stopped", why: "offline" });
    expect(asked).toHaveLength(1);

    // It had gone away before it asked, so nothing leaves.
    expect(
      await client.ask(folders.list, {}, { signal: going.signal }),
    ).toMatchObject({ why: "offline" });
    expect(asked).toHaveLength(1);
  });

  test("leaves nobody waiting between two tries either", async () => {
    const { asked, fetch } = answerWith(refuseToAnswer);
    const going = new AbortController();

    const asking = createPlain({
      fetch,
      wait: () => new Promise<void>(() => {}),
    }).ask(folders.list, {}, { signal: going.signal });

    await wait(1);
    going.abort();

    expect(await asking).toMatchObject({ why: "offline" });
    expect(asked).toHaveLength(1);
  });

  test("says when the first one is still at work, and waits for it", async () => {
    const underWay = say({ status: "underWay" }, 409);

    const done = say({
      status: "ok",
      value: { id: "folder_1", name: "New", revision: 1 },
    });

    const patient = answerWith(refuseToAnswer, underWay, done);

    expect(
      await createPlain({ fetch: patient.fetch }).ask(folders.create, {
        name: "New",
      }),
    ).toMatchObject({ status: "ok" });
    expect(patient.asked).toHaveLength(3);

    const never = answerWith(underWay);

    expect(
      await createPlain({ fetch: never.fetch }).ask(folders.create, {
        name: "New",
      }),
    ).toEqual({ status: "underWay" });
    expect(never.asked).toHaveLength(4);
  });
});

describe("an old app", () => {
  test.each([
    ["a failure of tomorrow", { status: "frozen" }, "frozen"],
    [
      "what the server could not read",
      { status: "unknown", why: "operation" },
      "operation",
    ],
    ["a server that stopped", { status: "stopped", why: "version" }, "version"],
    ["a failure without its data", { status: "planNeeded" }, "planNeeded"],
    [
      "an answer with other fields",
      { status: "ok", value: { nothing: 1 } },
      "answer",
    ],
    ["an answer without a reason", { status: "unknown" }, null],
  ])("is not broken by %s", async (_, body, code) => {
    const { fetch } = answerWith(say(body));

    expect(
      await createPlain({ fetch }).ask(folders.rename, { ...a, name: "New" }),
    ).toEqual({ status: "stopped", why: "unknown", code });
  });

  test("reads a value of tomorrow as unknown", async () => {
    const { fetch } = answerWith(
      say({
        status: "ok",
        value: { items: [{ id: "q", text: "t", mood: "wild" }], next: null },
      }),
    );

    expect(
      await createPlain({ fetch }).ask(folders.quotes.list, {
        ...a,
        cursor: null,
      }),
    ).toMatchObject({ value: { items: [{ mood: "unknown" }] } });
  });
});

describe("what the server says", () => {
  test("arrives with its data, and nothing beside it", async () => {
    const { fetch } = answerWith(
      say({ status: "folderLimit", most: 5, more: 1 }),
    );

    expect(
      await createPlain({ fetch }).ask(folders.create, { name: "New" }),
    ).toEqual({ status: "folderLimit", most: 5 });
  });

  test("names the code of a break, for whoever looks it up", async () => {
    const { fetch, asked } = answerWith(
      say({ status: "broken", code: "e1" }, 500),
    );

    expect(await createPlain({ fetch }).ask(folders.list, {})).toEqual({
      status: "stopped",
      why: "broken",
      code: "e1",
    });
    expect(asked).toHaveLength(1);
  });

  test.each([
    [{ name: "too_big", other: 1 }, { name: "too_big" }],
    ["?", {}],
  ])("tells which fields are wrong: %j", async (fields, expected) => {
    const { fetch } = answerWith(say({ status: "invalid", fields }));

    expect(
      await createPlain({ fetch }).ask(folders.create, { name: "New" }),
    ).toEqual({ status: "invalid", fields: expected });
  });

  test("is answered in one place when the app has said so", async () => {
    const { createPhone, heard } = createShopApp();
    const { client, state } = createPhone();

    state.who = null;

    expect(await client.ask(folders.list, {})).toEqual({
      status: "stopped",
      why: "answered",
      code: "signedOut",
    });
    expect(heard).toEqual(["to sign in"]);
  });
});

describe("what breaks in the app itself", () => {
  const broken = { status: "stopped", why: "broken", code: null };

  const breakDown = () => {
    throw new Error("No session");
  };

  test("is told, and nothing is sent when it is about what is sent", async () => {
    const report = vi.fn();
    const { asked, fetch } = answerWith(list);

    for (const options of [
      { headers: breakDown },
      { headers: async () => breakDown() },
    ]) {
      expect(
        await createPlain({ fetch, report, ...options }).ask(folders.list, {}),
      ).toEqual(broken);
    }

    expect(asked).toEqual([]);
    expect(report.mock.calls).toEqual([
      [new Error("No session"), { operation: "folders.list" }],
      [new Error("No session"), { operation: "folders.list" }],
    ]);
  });

  test("is told when a header cannot be sent, which would look like no network", async () => {
    const report = vi.fn();
    const { asked, fetch } = answerWith(list);

    const client = createPlain({
      fetch,
      report,
      headers: () => ({ name: "Жук" }),
    });

    expect(await client.ask(folders.list, {})).toEqual(broken);
    expect(asked).toEqual([]);
    expect(report.mock.calls).toEqual([
      [expect.any(TypeError), { operation: "folders.list" }],
    ]);
  });

  test("is told when it is about what the app does with an answer, and the answer stays", async () => {
    const report = vi.fn();
    const { fetch } = answerWith(say({ status: "signedOut" }, 401));

    expect(
      await createPlain({
        fetch,
        report,
        refused: { signedOut: breakDown },
      }).ask(folders.list, {}),
    ).toEqual({ status: "stopped", why: "answered", code: "signedOut" });
    expect(report).toHaveBeenCalledTimes(1);
  });

  test("is told as well when it breaks a moment later", async () => {
    const report = vi.fn();
    const { fetch } = answerWith(say({ status: "signedOut" }, 401));

    await createPlain({
      fetch,
      report,
      refused: { signedOut: async () => breakDown() },
    }).ask(folders.list, {});

    await vi.waitFor(() => {
      expect(report).toHaveBeenCalledTimes(1);
    });
  });

  test("is told when what is sent along never comes", async () => {
    vi.useFakeTimers();

    const report = vi.fn();
    const { asked, fetch } = answerWith(list);

    const client = createPlain({
      fetch,
      report,
      patience: "2s",
      headers: async () => new Promise(() => {}),
    });

    const said = client.ask(folders.list, {});

    await vi.advanceTimersByTimeAsync(2_000);
    expect(await said).toEqual(broken);
    expect(report.mock.calls).toEqual([
      [
        new Error("Accord: `headers` or `send` has brought nothing in 2s."),
        { operation: "folders.list" },
      ],
    ]);

    const stop = new AbortController();
    const stopped = client.ask(folders.list, {}, { signal: stop.signal });

    stop.abort();

    // Whoever asked has gone away, and that is nobody's mistake.
    expect(await stopped).toMatchObject({ why: "offline" });
    expect(report).toHaveBeenCalledTimes(1);
    expect(asked).toEqual([]);
  });

  test("goes to the console when whoever listens breaks as well", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(
      await createPlain({
        headers: breakDown,
        report: () => {
          throw new Error("Nobody is there");
        },
      }).ask(folders.list, {}),
    ).toEqual(broken);

    expect(error.mock.calls.map((call): unknown => call[1])).toEqual([
      new Error("No session"),
      new Error("Nobody is there"),
    ]);
  });

  test("is told when it is about the cache", async () => {
    const report = vi.fn();
    const { fetch } = answerWith(list);

    expect(
      await createPlain({
        fetch,
        report,
        cache: { begin: breakDown, heard: () => {} },
      }).ask(folders.rename, { ...a, name: "New" }),
    ).toEqual(broken);
    expect(report).toHaveBeenCalledTimes(1);
  });

  test("goes to the console when nobody else listens", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    await createClient<Api>({
      url: "",
      headers: breakDown,
      refused: { signedOut: () => {} },
    }).ask(folders.list, {});

    expect(error).toHaveBeenCalledWith(
      "Accord: this app broke while it asked folders.list",
      new Error("No session"),
    );
  });

  test("is a wrong patience, said where it is written", () => {
    expect(() => createPlain({ patience: "25d" })).toThrow(
      'Accord: "25d" is no patience. Write it like "30s", at most 24 days.',
    );
  });
});

describe("what would be refused", () => {
  test("is known before somebody presses the button", () => {
    const { createPhone, world } = createShopApp();
    const { client } = createPhone();

    expect(client.refusal(folders.rename)).toBeUndefined();
    world.users.set("ada", { id: "ada", plan: "free" });
    expect(client.refusal(folders.rename)).toEqual({
      status: "planNeeded",
      plan: "pro",
    });
    expect(client.refusal(folders.list)).toBeUndefined();
  });

  test("is nothing for a screen when the app answers it in one place", () => {
    const { client } = createShopApp().createPhone({
      guards: {
        signedIn: { ask: () => ({ status: "signedOut" }) },
        plan: { ask: () => ({ status: "planNeeded", plan: "pro" }) },
      },
    });

    expect(client.refusal(folders.rename)).toBeUndefined();
  });

  test("is nothing when the app's own question breaks, and it is told", () => {
    const { createPhone, reported } = createShopApp();

    const { client } = createPhone({
      guards: {
        plan: {
          ask: () => {
            throw new Error("No user yet");
          },
        },
      },
    });

    expect(client.refusal(folders.rename)).toBeUndefined();
    expect(reported).toEqual([new Error("No user yet")]);
  });
});
