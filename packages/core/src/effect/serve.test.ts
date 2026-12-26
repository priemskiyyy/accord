import { Context, Deferred, Effect, Fiber, Tracer } from "effect";
import {
  atLeast,
  given,
  inTime,
  keep,
  refuse,
  refuseWith,
  serve,
  toPromise,
} from "src/effect";
import type { EffectGuards, EffectServeOptions, EffectWork } from "src/effect";
import { failure, guard, query, request } from "src/index";
import type { Answer, Tree } from "src/index";
import { memory } from "src/server";
import type { Store } from "src/server";
import {
  api,
  limit,
  once,
  signedIn,
  version,
  within,
} from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import { createEffectGuards } from "src/shop/createEffectGuards.fixture";
import { createEffectWork } from "src/shop/createEffectWork.fixture";
import { createShopWorld } from "src/shop/createShopWorld.fixture";
import { createWorld } from "src/shop/createWorld.fixture";
import { pretend } from "src/shop/pretend.fixture";
import { samples } from "src/shop/samples.fixture";
import { silent } from "src/shop/silent.fixture";
import { attack } from "src/testing";
import { wait } from "src/testing/store/wait";
import { describe, expect, test } from "vitest";
import { z } from "zod";

const none = z.object({});

const ask = (
  body: unknown = {},
  {
    key = crypto.randomUUID(),
    ...more
  }: { key?: string; signal?: AbortSignal } = {},
) => ({
  headers: new Headers({ authorization: "ada" }),
  body,
  sent: { once: { key }, version: { app: "1.0.0" } },
  ...more,
});

/** One operation with these guards. The types have no part in it, as most of it is wrong on purpose. */
const createOne = (
  needs: unknown[],
  guards: { [name: string]: unknown },
  work: () => Effect.Effect<unknown, unknown, unknown>,
  more: { output?: z.ZodType; changed?: () => Effect.Effect<void> } = {},
) => {
  const reported: unknown[] = [];

  const { output = none, ...rest } = more;

  const tree = {
    a: {
      get: request({
        input: none,
        output,
        fails: [failure("full", 409)],
        needs: [signedIn],
      }),
    },
  };

  const server = serve(
    pretend<Tree>({ a: { get: { ...tree.a.get, needs } } }),
    pretend<EffectServeOptions<Tree, never>>({
      guards: {
        signedIn: (
          _: unknown,
          next: (gives: object) => Effect.Effect<unknown>,
        ) => next({ user: { id: "ada", plan: "pro" } }),
        ...guards,
      },
      work: { a: { get: work } },
      report: (error: unknown) => {
        reported.push(error);

        return `e${reported.length}`;
      },
      ...rest,
    }),
  );

  return { server, reported };
};

test("the shop on Effect holds, and is asked as much as the plain one", async () => {
  const create: typeof createShopWorld = (force) => {
    const world = createWorld();

    return {
      ...createShopWorld(force),
      serve: toPromise(
        serve(api, {
          guards: refuseWith(createEffectGuards(world), force),
          work: createEffectWork(world),
          report: () => "e1",
        }),
      ),
    };
  };

  const plain = await attack(api, { samples, create: createShopWorld });
  const { found, skipped, asked } = await attack(api, { samples, create });

  expect(found).toEqual([]);
  expect(skipped).toEqual([silent]);
  expect(asked).toBe(plain.asked);
});

describe("what leaves", () => {
  test.each<[string, Effect.Effect<unknown, unknown>, Answer["body"]]>([
    [
      "a failure of the contract",
      refuse({ status: "full" }),
      { status: "full" },
    ],
    [
      "a failure that the contract does not know",
      Effect.fail({ status: "secret", of: "ada" }),
      { status: "broken", code: "e1" },
    ],
    [
      "something that broke",
      Effect.die(new Error("no database")),
      { status: "broken", code: "e1" },
    ],
    [
      "work that interrupts itself",
      Effect.interrupt,
      { status: "broken", code: "e1" },
    ],
    ["an answer", Effect.succeed({}), { status: "ok", value: {} }],
  ])("%s", async (_, work, body) => {
    // An answer may be anything here, so what failed would fit as well.
    const { server, reported } = createOne([signedIn], {}, () => work, {
      output: z.looseObject({}),
    });

    expect((await toPromise(server)("a.get", ask())).body).toEqual(body);
    expect(reported).toHaveLength(body.status === "broken" ? 1 : 0);
  });

  test("the reason is reported as it was thrown, and the unknown failure is its cause", async () => {
    const error = new Error("no database");
    const thrown = createOne([signedIn], {}, () => Effect.die(error));
    const failed = createOne([signedIn], {}, () => Effect.fail(error));

    await toPromise(thrown.server)("a.get", ask());
    await toPromise(failed.server)("a.get", ask());

    expect(thrown.reported).toEqual([error]);
    expect(failed.reported).toMatchObject([
      {
        message:
          'Accord: the work of "a.get" failed with something that the contract does not know.',
        cause: error,
      },
    ]);
  });

  test("a guard cannot make up an answer, and cannot do the work twice", async () => {
    let runs = 0;

    const work = () =>
      Effect.sync(() => {
        runs += 1;

        return {};
      });

    const liar = createOne(
      [signedIn],
      {
        signedIn: () =>
          Effect.succeed({ http: 200, body: { status: "ok", value: "made" } }),
      },
      work,
    );

    const twice = createOne(
      [signedIn],
      {
        signedIn: (
          _: unknown,
          next: (gives: object) => Effect.Effect<unknown>,
        ) => Effect.andThen(next({}), next({})),
      },
      work,
    );

    expect((await toPromise(liar.server)("a.get", ask())).body.status).toBe(
      "broken",
    );
    expect(runs).toBe(0);
    expect((await toPromise(twice.server)("a.get", ask())).body.status).toBe(
      "broken",
    );
    expect(runs).toBe(1);
  });
});

describe("what the fiber has goes with it", () => {
  class Database extends Context.Service<Database, { name: string }>()(
    "test/Database",
  ) {}

  class Request extends Context.Service<Request, { id: number }>()(
    "test/Request",
  ) {}

  const tree = {
    a: {
      get: query({
        input: none,
        output: z.object({ text: z.string() }),
        fails: [],
        needs: [signedIn],
      }),
    },
  };

  const guards: EffectGuards<typeof tree, Database> = {
    signedIn: (_, next) =>
      next({ user: { id: "ada", plan: "pro" } }).pipe(
        Effect.provideService(Request, { id: 7 }),
        Effect.withSpan("guard"),
      ),
  };

  const work: EffectWork<typeof tree, Database> = {
    a: {
      get: Effect.fnUntraced(function* () {
        const { name } = yield* Database;
        const { user } = yield* given(signedIn);
        const context = yield* Effect.context();
        const request = Context.getOption(context, Request);
        const span = Context.getOption(context, Tracer.ParentSpan);

        return {
          text: JSON.stringify([
            name,
            user.id,
            request._tag === "Some" ? request.value.id : null,
            span._tag === "Some" && span.value._tag === "Span"
              ? span.value.name
              : null,
          ]),
        };
      }),
    },
  };

  test("its services, those that a guard adds, and its span", async () => {
    const server = toPromise(
      serve(tree, { guards, work }),
      Context.make(Database, { name: "main" }),
    );

    expect(await server("a.get", ask())).toEqual({
      http: 200,
      body: { status: "ok", value: { text: '["main","ada",7,"guard"]' } },
    });
  });
});

/** Work that opens something, tells when it has begun, and never ends by itself. */
const createSlow = () => {
  const said: string[] = [];
  const begun = Deferred.makeUnsafe<void>();

  const work = () =>
    Effect.acquireUseRelease(
      Effect.sync(() => {
        said.push("open");
      }),
      () => Effect.andThen(Deferred.succeed(begun, undefined), Effect.never),
      () =>
        Effect.promise(async () => {
          await wait(20);
          said.push("closed");
        }),
    );

  return { said, begun: Effect.runPromise(Deferred.await(begun)), work };
};

describe("stopping", () => {
  test("a client that goes away stops the work, and nobody is told that something broke", async () => {
    const { said, begun, work } = createSlow();
    const { server, reported } = createOne([signedIn], {}, work);
    const gone = new AbortController();

    const asked = toPromise(server)("a.get", ask({}, { signal: gone.signal }));

    await begun;
    gone.abort();

    expect(await asked).toEqual({
      http: 500,
      body: { status: "broken", code: "stopped" },
    });
    expect(said).toEqual(["open", "closed"]);
    expect(reported).toEqual([]);
  });

  test("whoever interrupts the fiber waits until everything is closed", async () => {
    const { said, begun, work } = createSlow();
    const { server } = createOne([signedIn], {}, work);

    await Effect.runPromise(
      Effect.gen(function* () {
        const fiber = yield* Effect.forkChild(server("a.get", ask()));

        yield* Effect.promise(() => begun);
        yield* Fiber.interrupt(fiber);
        said.push("over");
      }),
    );

    expect(said).toEqual(["open", "closed", "over"]);
  });

  test("`within` stops the work, and answers when everything is closed", async () => {
    const { said, work } = createSlow();

    const { server, reported } = createOne(
      [signedIn, within("1s")],
      { within: inTime },
      work,
    );

    expect((await toPromise(server)("a.get", ask())).body).toEqual({
      status: "tookTooLong",
    });
    expect(said).toEqual(["open", "closed"]);
    expect(reported).toEqual([]);
  });

  test("a time that is none is a mistake", async () => {
    const { server, reported } = createOne(
      [{ ...within("1s"), options: "soon" }],
      { within: inTime },
      () => Effect.succeed({}),
    );

    await toPromise(server)("a.get", ask());
    expect(reported).toEqual([new Error('Accord: "soon" is no time.')]);
  });
});

describe("`once` and `limit`", () => {
  /** A store that says how its transactions end. */
  const watchStore = () => {
    const ends: string[] = [];
    const store = memory();

    const watched: Store<{ write: (text: string) => void }> = {
      ...store,
      once: async (asked, work) => {
        const rows: string[] = [];

        try {
          const kept = await store.once(asked, () =>
            work({ write: (text) => rows.push(text) }),
          );

          ends.push(`saved ${rows.join()}`);

          return kept;
        } catch (error) {
          ends.push("taken back");

          throw error;
        }
      },
    };

    return { ends, watched };
  };

  const who = Effect.map(given(signedIn), ({ user }) => user.id);

  test("the work has `tx`, is done once, and is heard again", async () => {
    const { ends, watched } = watchStore();
    let runs = 0;

    const { server } = createOne(
      [signedIn, once],
      keep({ store: watched, who }),
      Effect.fnUntraced(function* () {
        const { tx } = yield* given(once);

        runs += 1;
        pretend<{ write: (text: string) => void }>(tx).write("row");

        return {};
      }),
    );

    const key = crypto.randomUUID();
    const first = await toPromise(server)("a.get", ask({}, { key }));

    expect(first.http).toBe(200);
    expect(await toPromise(server)("a.get", ask({}, { key }))).toEqual(first);
    expect(
      (await toPromise(server)("a.get", ask({ x: 1 }, { key }))).body,
    ).toEqual({ status: "keyReused" });
    expect(runs).toBe(1);
    expect(ends).toEqual(["saved row", "saved ", "saved "]);
  });

  test("a store may do the work anew when nothing of it was saved", async () => {
    const store = memory();
    let runs = 0;

    const { server, reported } = createOne(
      [signedIn, once],
      keep({
        store: {
          ...store,
          once: (one, work) =>
            store.once(one, async (tx) => {
              await work(tx);

              return work(tx);
            }),
        },
        who,
      }),
      () =>
        Effect.sync(() => {
          runs += 1;

          return {};
        }),
    );

    expect((await toPromise(server)("a.get", ask())).http).toBe(200);
    expect(runs).toBe(2);
    expect(reported).toEqual([]);
  });

  test("a request that is stopped takes its transaction back, and the key is free", async () => {
    const { ends, watched } = watchStore();
    const { said, begun, work } = createSlow();
    const key = crypto.randomUUID();
    let isSlow = true;

    const { server, reported } = createOne(
      [signedIn, once],
      keep({ store: watched, who }),
      () => {
        if (isSlow) {
          return work();
        }

        return Effect.succeed({});
      },
    );

    const gone = new AbortController();

    const asked = toPromise(server)(
      "a.get",
      ask({}, { key, signal: gone.signal }),
    );

    await begun;
    gone.abort();
    await asked;

    expect(said).toEqual(["open", "closed"]);
    expect(ends).toEqual(["taken back"]);
    expect(reported).toEqual([]);

    isSlow = false;
    expect((await toPromise(server)("a.get", ask({}, { key }))).http).toBe(200);
  });

  test("everybody has their own keys and their own limit", async () => {
    const world = createWorld();

    const server = toPromise(
      serve(api, {
        guards: createEffectGuards(world),
        work: createEffectWork(world),
      }),
    );

    const key = crypto.randomUUID();

    const create = (id: string) =>
      server("folders.create", {
        ...ask({ name: "New" }, { key }),
        headers: new Headers({ authorization: id }),
      });

    const adas = await create("ada");
    const bobs = await create("bob");

    expect([adas.http, bobs.http]).toEqual([200, 200]);
    expect(bobs).not.toEqual(adas);
  });

  test("`limit` lets in so many", async () => {
    const { server } = createOne(
      [signedIn, limit("2 per day")],
      keep({ store: memory(), who }),
      () => Effect.succeed({}),
    );

    const statuses: string[] = [];

    for (let turn = 0; turn < 3; turn += 1) {
      statuses.push((await toPromise(server)("a.get", ask())).body.status);
    }

    expect(statuses).toEqual(["ok", "ok", "limited"]);
  });
});

test("`version` refuses an app that is too old", async () => {
  const run = async (least: Parameters<typeof atLeast>[0]) => {
    const { server } = createOne([version], { version: atLeast(least) }, () =>
      Effect.succeed({}),
    );

    return (await toPromise(server)("a.get", ask())).body;
  };

  expect(await run("1.0.0")).toMatchObject({ status: "ok" });
  expect(await run("1.0.1")).toEqual({ status: "outdated", least: "1.0.1" });
});

test("a good answer is one, whatever stands in it", async () => {
  const { server, reported } = createOne(
    [signedIn],
    {},
    () => Effect.succeed({ status: "full", id: "1" }),
    { output: z.object({ id: z.string() }) },
  );

  expect(await toPromise(server)("a.get", ask())).toEqual({
    http: 200,
    body: { status: "ok", value: { id: "1" } },
  });
  expect(reported).toEqual([]);
});

describe("`changed`", () => {
  test("is an effect, has the services, and the answer waits for it", async () => {
    const heard: unknown[] = [];
    const world = createWorld();

    const server = serve(api, {
      guards: createEffectGuards(world),
      work: createEffectWork(world),
      changed: ({ path, isGone, given: gives }) =>
        Effect.promise(async () => {
          await wait(5);
          heard.push([path, isGone, gives.user?.id]);
        }),
    });

    await toPromise(server)("folders.delete", ask({ id: "folder_ada" }));
    await toPromise(server)("folders.list", ask());

    expect(heard).toEqual([["folders.delete", true, "ada"]]);
  });

  test("is heard to its end, also when whoever asked goes away meanwhile", async () => {
    const heard: string[] = [];
    const stop = new AbortController();

    const { server } = createOne([signedIn], {}, () => Effect.succeed({}), {
      changed: Effect.fnUntraced(function* () {
        stop.abort();
        yield* Effect.sleep(20);
        heard.push("changed");
      }),
    });

    await toPromise(server)("a.get", ask({}, { signal: stop.signal }));

    expect(heard).toEqual(["changed"]);
  });

  test("when it breaks, the write stays saved, and it is reported", async () => {
    const error = new Error("nobody listens");

    const { server, reported } = createOne(
      [signedIn],
      {},
      () => Effect.succeed({}),
      { changed: () => Effect.die(error) },
    );

    expect((await toPromise(server)("a.get", ask())).http).toBe(200);
    expect(reported).toEqual([error]);
  });
});

test("two requests at the same moment do not share what their guards gave", async () => {
  const world = createWorld();
  const gate = Deferred.makeUnsafe<void>();

  const work: EffectWork<Api> = {
    ...createEffectWork(world),
    widget: {
      get: Effect.fnUntraced(function* () {
        yield* Deferred.await(gate);

        const { user } = yield* given(signedIn);

        return { folders: user.id === "ada" ? 1 : 2, quotes: 0 };
      }),
    },
  };

  const server = toPromise(
    serve(api, { guards: createEffectGuards(world), work }),
  );

  const all = ["ada", "bob", "ada"].map((id) =>
    server("widget.get", {
      ...ask(),
      headers: new Headers({ authorization: id }),
    }),
  );

  await Effect.runPromise(Deferred.succeed(gate, undefined));

  expect(
    (await Promise.all(all)).map(({ body }) => body["value"]),
  ).toMatchObject([{ folders: 1 }, { folders: 2 }, { folders: 1 }]);
});

test("a gap is said when the server starts", () => {
  const closed = guard("closed", { isDoor: true, fails: [] });

  expect(() =>
    serve(
      {
        a: {
          get: query({
            input: none,
            output: none,
            fails: [],
            needs: [closed],
          }),
        },
      },
      pretend<EffectServeOptions<Tree, never>>({ guards: {}, work: { a: {} } }),
    ),
  ).toThrow("Accord: nobody");
});
