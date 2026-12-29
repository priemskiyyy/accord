import { format } from "node:util";
import { version, within } from "src/guards";
import { failure, guard, query, request } from "src/index";
import { atLeast, inTime, keep, memory, serve } from "src/server";
import type { Guards, ServeOptions, Work } from "src/server";
import { api, Folder, limit, mine, once, signedIn } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import { createGuards } from "src/shop/createGuards.fixture";
import { createWork } from "src/shop/createWork.fixture";
import { createWorld } from "src/shop/createWorld.fixture";
import { pretend } from "src/shop/pretend.fixture";
import { wait } from "src/testing/store/wait";
import { afterEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const none = z.object({});

const parse = (text: string): { [name: string]: unknown } =>
  pretend(JSON.parse(text));

const createShop = (
  more: Partial<ServeOptions<Api>> = {},
  { isQuiet = false } = {},
) => {
  const world = createWorld();
  const reported: unknown[] = [];

  const report = (error: unknown) => {
    reported.push(error);

    return `e${reported.length}`;
  };

  const server = serve(api, {
    guards: createGuards(world),
    work: createWork(world),
    ...(isQuiet ? {} : { report }),
    ...more,
  });

  const ask = (path: string, body: unknown, who = "ada", key?: string) =>
    server(path, {
      headers: new Headers({ authorization: who }),
      body,
      sent: { once: { key: key ?? crypto.randomUUID() } },
    });

  return { world, reported, server, ask };
};

/** One operation with these guards, and work that says what it was given. */
const createOne = (
  needs: unknown[],
  guards: { [name: string]: unknown },
  work: (input: unknown, given: unknown) => Promise<unknown> = async () => ({}),
) => {
  const tree = {
    one: {
      do: {
        ...request({ input: none, output: none, fails: [], needs: [signedIn] }),
        needs,
      },
    },
  };

  const reported: string[] = [];

  const server = serve(pretend<Api>(tree), {
    guards: pretend<Guards<Api>>(guards),
    work: pretend<Work<Api>>({ one: { do: work } }),
    report: (error) => {
      reported.push(format(error));

      return "e1";
    },
  });

  return {
    reported,
    ask: (sent: { [name: string]: unknown } = {}, body: unknown = {}) =>
      server("one.do", { headers: new Headers(), body, sent }),
  };
};

const pass = async (_: unknown, next: (gives: object) => unknown) => next({});

describe("one request", () => {
  test("goes through the guards to the work, and only what the contract says comes back", async () => {
    const { ask } = createShop();

    expect(await ask("folders.get", { id: "folder_ada" })).toEqual({
      http: 200,
      body: {
        status: "ok",
        value: { id: "folder_ada", name: "First", revision: 1 },
      },
    });
  });

  test("an operation that nobody has", async () => {
    const { ask } = createShop();

    for (const path of ["folders", "folders.get.x", "__proto__", "toString"]) {
      expect(await ask(path, {})).toEqual({
        http: 404,
        body: { status: "unknown" },
      });
    }
  });

  test("a refusal has its own number, and nothing that the guard said beside it", async () => {
    const { ask, world } = createShop();

    world.users.set("ada", { id: "ada", plan: "free" });

    expect(await ask("folders.create", { name: "x" })).toEqual({
      http: 402,
      body: { status: "planNeeded", plan: "pro" },
    });
  });

  test("a refusal and a failure take nothing with them that the contract does not say", async () => {
    const hidden = { secret: "s3cret", owner: "bob" };
    const world = createWorld();

    const refusing = createShop({
      guards: {
        ...createGuards(world),
        plan: async () =>
          pretend({ status: "planNeeded", plan: "pro", ...hidden }),
      },
    });

    expect((await refusing.ask("folders.create", { name: "x" })).body).toEqual({
      status: "planNeeded",
      plan: "pro",
    });

    const work = createWork(world);

    const failing = createShop({
      work: {
        ...work,
        folders: {
          ...work.folders,
          create: async () =>
            pretend({ status: "folderLimit", most: 5, ...hidden }),
        },
      },
    });

    expect((await failing.ask("folders.create", { name: "x" })).body).toEqual({
      status: "folderLimit",
      most: 5,
    });

    const strange = createShop({
      guards: {
        ...createGuards(world),
        signedIn: async () => pretend({ status: "signedOut", ...hidden }),
      },
    });

    expect((await strange.ask("folders.create", { name: "x" })).body).toEqual({
      status: "signedOut",
    });
  });

  test("a refusal of the work with data that nobody expects breaks", async () => {
    const work = createWork(createWorld());

    const { ask, reported } = createShop({
      work: {
        ...work,
        folders: {
          ...work.folders,
          create: async () => pretend({ status: "folderLimit", most: "many" }),
        },
      },
    });

    expect((await ask("folders.create", { name: "x" })).http).toBe(500);
    expect(reported[0]).toHaveProperty(
      "message",
      expect.stringContaining("expected number, received string"),
    );
  });

  test("a stranger hears the same for a good input and for rubbish", async () => {
    const { server } = createShop();

    const askAsNobody = (body: unknown) =>
      server("folders.get", { headers: new Headers(), body, sent: {} });

    const good = await askAsNobody({ id: "folder_ada" });

    expect(good.body).toEqual({ status: "signedOut" });

    for (const rubbish of [{ id: 1 }, {}, null, "x", { id: "nobody" }]) {
      expect(await askAsNobody(rubbish)).toEqual(good);
    }
  });

  test("a failure of the work has its data", async () => {
    const { ask } = createShop();

    for (let at = 0; at < 4; at += 1) {
      await ask("folders.create", { name: "x" });
    }

    expect(await ask("folders.create", { name: "x" })).toEqual({
      http: 409,
      body: { status: "folderLimit", most: 5 },
    });
  });

  test("an input that does not fit says which field", async () => {
    const { ask } = createShop();

    expect(await ask("folders.create", { name: " " })).toEqual({
      http: 422,
      body: { status: "invalid", fields: { name: "too_small" } },
    });

    expect(await ask("folders.create", null)).toEqual({
      http: 422,
      body: { status: "invalid", fields: { input: "invalid_type" } },
    });
  });

  test.each([
    ["a zero", { name: "a\u0000" }, "not_allowed"],
    ["half a character", { name: "\ud800" }, "not_allowed"],
    ["a bad name", { name: "a", "\u0000": 1 }, "not_allowed"],
    ["a prototype", parse('{"name":"a","__proto__":{}}'), "not_allowed"],
    [
      "something too deep",
      parse(`{"name":"a","more":${"[".repeat(100)}${"]".repeat(100)}}`),
      "too_deep",
    ],
  ])("%s is refused whatever the schema says", async (_, body, said) => {
    const { ask } = createShop();

    expect((await ask("folders.create", body)).body).toEqual({
      status: "invalid",
      fields: { input: said },
    });
  });

  test("what a guard is sent is named after the guard", async () => {
    const { server } = createShop();

    const { body } = await server("folders.create", {
      headers: new Headers({ authorization: "ada" }),
      body: { name: "x" },
      sent: pretend(Object.create({ once: { key: crypto.randomUUID() } })),
    });

    expect(body).toEqual({
      status: "invalid",
      fields: { "once.input": "invalid_type" },
    });
  });
});

describe("a guard", () => {
  test("is asked for its part of the input alone, and the operation may ask less of it", async () => {
    const strict = guard("strict", {
      reads: z.object({ id: z.string().min(3) }),
    });

    const tree = {
      one: {
        get: query({
          input: z.object({ id: z.string(), name: z.string() }),
          output: none,
          fails: [],
          needs: [signedIn, strict],
        }),
      },
    };

    const seen: unknown[] = [];

    const server = serve(tree, {
      guards: {
        signedIn: createGuards(createWorld()).signedIn,
        strict: async ({ input }, next) => {
          seen.push(input);

          return next({});
        },
      },
      work: { one: { get: async () => ({}) } },
    });

    const ask = (id: string) =>
      server("one.get", {
        headers: new Headers({ authorization: "ada" }),
        body: { id, name: "x" },
        sent: {},
      });

    expect((await ask("abc")).body.status).toBe("ok");

    expect((await ask("a")).body).toEqual({
      status: "invalid",
      fields: { id: "too_small" },
    });

    expect(seen).toEqual([{ id: "abc" }]);
  });

  test("that calls next twice breaks, and the work is done once", async () => {
    let done = 0;

    const { ask, reported } = createOne(
      [signedIn],
      {
        signedIn: async (_: unknown, next: (gives: object) => unknown) => {
          await next({});

          return next({});
        },
      },
      async () => {
        done += 1;

        return {};
      },
    );

    expect((await ask()).body).toEqual({ status: "broken", code: "e1" });
    expect(done).toBe(1);
    expect(reported[0]).toContain('"signedIn" of "one.do" called next twice');
  });

  test("that answers by itself breaks", async () => {
    const { ask, reported } = createOne([signedIn], {
      signedIn: async () => ({ http: 200, body: { status: "ok" } }),
    });

    expect((await ask()).http).toBe(500);
    expect(reported[0]).toContain("something that is no refusal of its own");
  });

  test("that refuses with data that do not fit breaks", async () => {
    const odd = guard("odd", {
      isDoor: true,
      fails: [failure("odd", 409, z.object({ most: z.number() }))],
    });

    const { ask } = createOne([odd], {
      odd: async () => ({ status: "odd", most: "many" }),
    });

    expect((await ask()).body.status).toBe("broken");
  });

  test("hears when whoever asked has gone away", async () => {
    const controller = new AbortController();
    const signals: unknown[] = [];

    const tree = { widget: { get: { ...api.widget.get, from: [] } } };

    const guards: Guards<typeof tree> = {
      signedIn: async ({ signal }) => {
        signals.push(signal);

        return { status: "signedOut" };
      },
    };

    const server = serve(tree, {
      guards,
      work: createWork(createWorld()),
    });

    await server("widget.get", {
      headers: new Headers(),
      body: {},
      sent: {},
      signal: controller.signal,
    });

    expect(signals).toEqual([controller.signal]);
  });
});

describe("what goes wrong inside", () => {
  test("stays inside, and the client hears a number", async () => {
    const error = new Error("password=hunter2 at db.internal");
    const world = createWorld();
    const work = createWork(world);

    const { ask, reported } = createShop({
      work: {
        ...work,
        widget: {
          get: async () => {
            throw error;
          },
        },
      },
    });

    expect(await ask("widget.get", {})).toEqual({
      http: 500,
      body: { status: "broken", code: "e1" },
    });

    expect(reported).toEqual([error]);
  });

  test("an answer that does not fit is not sent", async () => {
    const work = createWork(createWorld());

    const { ask, reported } = createShop({
      work: {
        ...work,
        widget: { get: async () => pretend({ folders: "many" }) },
      },
    });

    expect((await ask("widget.get", {})).body).toEqual({
      status: "broken",
      code: "e1",
    });

    expect(format(reported[0])).toContain("folders");
  });

  test("goes to the console when nobody said where", async () => {
    const written = vi.spyOn(console, "error").mockReturnValue();

    const { ask } = createShop(
      {
        changed: async () => {
          throw new Error("no push today");
        },
      },
      { isQuiet: true },
    );

    expect((await ask("folders.delete", { id: "folder_ada" })).http).toBe(200);
    expect(written).toHaveBeenCalledOnce();
    expect(format(written.mock.calls[0])).toContain("folders.delete");
  });

  test("a report that breaks itself is no reason to tell more", async () => {
    vi.spyOn(console, "error").mockReturnValue();

    const { ask } = createShop({
      report: () => {
        throw new Error("the log is full");
      },
      work: {
        ...createWork(createWorld()),
        widget: {
          get: async () => {
            throw new Error("secret");
          },
        },
      },
    });

    const { http, body } = await ask("widget.get", {});

    expect(http).toBe(500);
    expect(body.status).toBe("broken");
    expect(JSON.stringify(body)).not.toContain("secret");
  });
});

describe("after a write", () => {
  test("everybody hears what it was, and never what is in it", async () => {
    const told: unknown[] = [];

    const { ask, world } = createShop({
      changed: (saved) => {
        told.push(saved);
      },
    });

    const user = world.users.get("ada");
    const folder = world.folders.get("folder_ada");

    await ask("folders.delete", { id: "folder_bob" });
    await ask("folders.get", { id: "folder_ada" });
    await ask("folders.delete", { id: "folder_ada" });

    expect(told).toEqual([
      { path: "folders.delete", isGone: true, given: { user, folder } },
    ]);
  });

  test("a client that hears ok can be sure that the others were told", async () => {
    let isTold = false;

    const { ask } = createShop({
      changed: async () => {
        await wait(1);
        isTold = true;
      },
    });

    await ask("folders.create", { name: "x" });

    expect(isTold).toBe(true);
  });
});

describe("a server that lacks something does not start", () => {
  const world = createWorld();
  const guards = createGuards(world);
  const work = createWork(world);

  test("a guard", () => {
    expect(() =>
      serve(api, { guards: { ...guards, plan: pretend(undefined) }, work }),
    ).toThrow('nobody wrote the guard "plan" of "folders.create"');
  });

  test("the work", () => {
    expect(() =>
      serve(api, { guards, work: { ...work, widget: pretend({}) } }),
    ).toThrow('nobody does the work of "widget.get"');

    expect(() =>
      serve(api, {
        guards,
        work: { ...work, widget: pretend(async () => {}) },
      }),
    ).toThrow('nobody does the work of "widget.get"');

    expect(() =>
      serve(api, { guards, work: pretend({ folders: work.folders }) }),
    ).toThrow('nobody does the work of "widget.get"');
  });

  test("a folder that is named in `from`", () => {
    const tree = {
      ...api,
      widget: { get: { ...api.widget.get, from: ["foldres"] } },
    };

    expect(() => serve(tree, { guards, work })).toThrow(
      '"widget.get" says from: ["foldres"], and there is no such folder',
    );
  });

  test("a good name", () => {
    expect(() =>
      serve(pretend<Api>({ "a.b": api.widget }), { guards, work }),
    ).toThrow('"a.b" is no name for an operation or a folder');
  });
});

describe("once and limit", () => {
  test("the same key of another person is another request", async () => {
    const { ask } = createShop();
    const key = crypto.randomUUID();
    const ada = await ask("folders.create", { name: "ada" }, "ada", key);
    const bob = await ask("folders.create", { name: "bob" }, "bob", key);

    expect([ada.body["value"], bob.body["value"]]).toMatchObject([
      { name: "ada" },
      { name: "bob" },
    ]);
  });

  test("the same key for another operation is another request", async () => {
    const { ask } = createShop();
    const key = crypto.randomUUID();
    const quote = { id: "folder_ada", text: "x" };

    await ask("folders.create", { name: "x" }, "ada", key);

    expect((await ask("folders.quotes.add", quote, "ada", key)).http).toBe(200);
  });

  test("a key may be an id of the app, and is still done once", async () => {
    const { ask } = createShop();
    const key = "order_01h455vb4pex5vsknk084sn02q";

    const first = await ask("folders.create", { name: "x" }, "ada", key);
    const second = await ask("folders.create", { name: "x" }, "ada", key);

    expect(first.http).toBe(200);
    expect(second).toEqual(first);
  });

  test.each([
    { key: "", says: "too_small" },
    { key: "x".repeat(256), says: "too_big" },
  ])("a key that is $says never reaches the store", async ({ key, says }) => {
    const { ask } = createShop();

    expect(await ask("folders.create", { name: "x" }, "ada", key)).toEqual({
      http: 422,
      body: { status: "invalid", fields: { "once.key": says } },
    });
  });

  test("the longest key is a key", async () => {
    const { ask } = createShop();
    const longest = "x".repeat(255);

    expect(
      (await ask("folders.create", { name: "x" }, "ada", longest)).http,
    ).toBe(200);
  });

  test("the order of the fields makes no other input", async () => {
    const { ask } = createShop();
    const key = crypto.randomUUID();

    const first = await ask(
      "folders.quotes.add",
      { id: "folder_ada", text: "x" },
      "ada",
      key,
    );

    const second = await ask(
      "folders.quotes.add",
      { text: "x", id: "folder_ada" },
      "ada",
      key,
    );

    expect(second).toEqual(first);
  });

  test("the store never sees what was sent, as it may be a password", async () => {
    const store = memory();
    const seen = vi.spyOn(store, "once");
    const world = createWorld();

    const tree = {
      folders: {
        create: request({
          input: z.object({ password: z.string() }),
          output: none,
          fails: [],
          needs: [signedIn, once],
        }),
      },
    };

    const guards: Guards<typeof tree> = {
      signedIn: createGuards(world).signedIn,
      ...keep({ store, who: ({ user }) => user.id }),
    };

    const server = serve(tree, {
      guards,
      work: { folders: { create: async () => ({}) } },
    });

    const ask = (password: string, key: string) =>
      server("folders.create", {
        headers: new Headers({ authorization: "ada" }),
        body: { password },
        sent: { once: { key } },
      });

    const key = crypto.randomUUID();

    expect((await ask("s3cret", key)).http).toBe(200);
    expect((await ask("s3cret", key)).http).toBe(200);
    expect((await ask("other", key)).body).toEqual({ status: "keyReused" });
    await ask("s3cret", crypto.randomUUID());

    const inputs = seen.mock.calls.map(([{ input }]) => input);

    expect(JSON.stringify(seen.mock.calls)).not.toContain("s3cret");
    expect(inputs[1]).toBe(inputs[0]);
    // Two people with the same password do not look alike either.
    expect(inputs[3]).not.toBe(inputs[0]);
  });

  test("a kept answer that a newer server would not give is not given", async () => {
    const store = memory();
    const key = crypto.randomUUID();
    const world = createWorld();

    const createServer = (output: z.ZodType) => {
      const tree = {
        folders: {
          create: request({
            input: none,
            output: pretend<typeof Folder>(output),
            fails: [],
            needs: [signedIn, once],
          }),
        },
      };

      const guards: Guards<typeof tree> = {
        signedIn: createGuards(world).signedIn,
        ...keep({ store, who: ({ user }) => user.id }),
      };

      return serve(tree, {
        guards,
        work: {
          folders: {
            create: async () => ({ id: "folder_1", name: "x", revision: 1 }),
          },
        },
        report: () => "e1",
      });
    };

    const asked = {
      headers: new Headers({ authorization: "ada" }),
      body: {},
      sent: { once: { key } },
    };

    expect((await createServer(Folder)("folders.create", asked)).http).toBe(
      200,
    );

    const newer = createServer(Folder.extend({ color: z.string() }));

    expect((await newer("folders.create", asked)).body).toEqual({
      status: "broken",
      code: "e1",
    });
  });

  test("a limit is counted for each person, and says until when", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-01T10:20:00Z") });

    const tree = {
      folders: {
        get: query({
          input: none,
          output: none,
          fails: [],
          needs: [signedIn, limit("2 per hour")],
        }),
      },
    };

    const guards: Guards<typeof tree> = {
      signedIn: createGuards(createWorld()).signedIn,
      ...keep({ store: memory(), who: ({ user }) => user.id }),
    };

    const server = serve(tree, {
      guards,
      work: { folders: { get: async () => ({}) } },
    });

    const ask = (who: string) =>
      server("folders.get", {
        headers: new Headers({ authorization: who }),
        body: {},
        sent: {},
      });

    expect((await ask("ada")).http).toBe(200);
    expect((await ask("ada")).http).toBe(200);

    expect(await ask("ada")).toEqual({
      http: 429,
      body: { status: "limited", until: "2027-01-01T11:00:00.000Z" },
    });

    expect((await ask("bob")).http).toBe(200);

    vi.setSystemTime(new Date("2027-01-01T11:00:00Z"));

    expect((await ask("ada")).http).toBe(200);
  });

  test("a limit that is none breaks", async () => {
    const { ask, reported } = createOne(
      [signedIn, { ...limit("1 per day"), options: "1 per week" }],
      { signedIn: pass, ...keep({ store: memory(), who: () => "ada" }) },
    );

    expect((await ask()).http).toBe(500);
    expect(reported[0]).toContain('"1 per week" is no limit');
  });
});

describe("the ready halves", () => {
  test("within: the client hears it when the time is over", async () => {
    vi.useFakeTimers();

    const { ask } = createOne(
      [{ ...within("5s"), isDoor: true }],
      { within: inTime },
      () => new Promise(() => {}),
    );

    const answer = ask();

    await vi.advanceTimersByTimeAsync(5_000);

    expect(await answer).toEqual({
      http: 504,
      body: { status: "tookTooLong" },
    });

    expect(vi.getTimerCount()).toBe(0);
  });

  test("within: work that breaks after the time is over is nobody's problem", async () => {
    vi.useFakeTimers();

    const { ask } = createOne(
      [{ ...within("1s"), isDoor: true }],
      { within: inTime },
      async () => {
        await wait(2_000);

        throw new Error("too late");
      },
    );

    const answer = ask();

    await vi.advanceTimersByTimeAsync(3_000);

    expect((await answer).body.status).toBe("tookTooLong");
  });

  test("within: work that is in time leaves no timer", async () => {
    vi.useFakeTimers();

    const { ask } = createOne([{ ...within("1s"), isDoor: true }], {
      within: inTime,
    });

    expect((await ask()).http).toBe(200);
    expect(vi.getTimerCount()).toBe(0);
  });

  test("within: a time that is none breaks", async () => {
    const { ask, reported } = createOne(
      [{ ...within("1s"), isDoor: true, options: "soon" }],
      { within: inTime },
    );

    expect((await ask()).http).toBe(500);
    expect(reported[0]).toContain('"soon" is no time');
  });

  test.each([
    ["1.4.0", 200],
    ["1.4", 200],
    ["1.10.0", 200],
    ["2", 200],
    ["v1.4.1", 200],
    ["1.4.0-beta", 200],
    ["1.3.9", 426],
    ["0.9.9", 426],
    ["1", 426],
    ["", 426],
    ["newest", 426],
  ])("version: %s", async (app, http) => {
    const { ask } = createOne([{ ...version, isDoor: true }], {
      version: atLeast("1.4.0"),
    });

    expect((await ask({ version: { app } })).http).toBe(http);
  });

  test("version: an app that is too old hears which one it needs", async () => {
    const { ask } = createOne([{ ...version, isDoor: true }], {
      version: atLeast("1.4.0"),
    });

    expect((await ask({ version: { app: "1.0.0" } })).body).toEqual({
      status: "outdated",
      least: "1.4.0",
    });
  });
});

test("the folder that a guard has found is the one that the work gets", async () => {
  const { ask, world } = createShop();

  await ask("folders.rename", { id: "folder_ada", name: "Other" });

  expect(world.folders.get("folder_ada")?.name).toBe("Other");
  expect(world.folders.get("folder_bob")?.name).toBe("First");
  expect(mine.name).toBe("mine");
});
