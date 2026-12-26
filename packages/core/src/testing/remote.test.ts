import { once } from "node:events";
import { createServer } from "node:http";
import { hono } from "src/hono";
import { serve } from "src/server";
import type { Guards } from "src/server";
import { api } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import { createGuards } from "src/shop/createGuards.fixture";
import { createShopWorld } from "src/shop/createShopWorld.fixture";
import { createWork } from "src/shop/createWork.fixture";
import { createWorld } from "src/shop/createWorld.fixture";
import { pretend } from "src/shop/pretend.fixture";
import { samples } from "src/shop/samples.fixture";
import { silent } from "src/shop/silent.fixture";
import { attack, createTrial, remote, stress } from "src/testing";
import { list } from "src/tools";
import { describe, expect, test } from "vitest";

const url = "https://api.example/v1/";

/** The shop behind HTTP, as an app would reach it. Nobody can tell it from here to refuse. */
const create = () => {
  const app = hono(createShopWorld(null).serve);

  return {
    ...createShopWorld(null),
    serve: remote(url, {
      fetch: async (to, init) =>
        app.request(to.replace("https://api.example/v1", ""), init),
    }),
  };
};

const asked = {
  headers: new Headers({ authorization: "ada" }),
  body: {},
  sent: {},
};

describe("a server that is somewhere else", () => {
  test("is attacked as one that is here, and what could not be tried is said", async () => {
    const { found, skipped } = await attack(api, {
      samples,
      create: (force) => {
        if (force !== null) {
          return null;
        }

        return create();
      },
    });

    expect(found).toEqual([]);

    expect(new Set(skipped)).toEqual(
      new Set([
        silent,
        ...list(api).map(
          ([path]) =>
            `${path}: \`create\` made no world where a guard refuses, so no refusal of a guard was seen`,
        ),
      ]),
    );
  });

  test("holds under stress", async () => {
    const { found, asked: count } = await stress(api, { samples, create });

    expect(found).toEqual([]);
    expect(count).toBeGreaterThan(300);
  });

  test("a hole is found through HTTP as well", async () => {
    const { found } = await attack(api, {
      samples,
      only: ["folders.get"],
      create: (force) => {
        if (force !== null) {
          return null;
        }

        const world = createWorld();

        const guards: Guards<Api> = {
          ...createGuards(world),
          mine: async ({ input }, next) => {
            const folder = world.folders.get(input.id);

            if (folder === undefined) {
              return { status: "folderNotFound" };
            }

            return next({ folder });
          },
        };

        const app = hono(serve(api, { guards, work: createWork(world) }));

        return {
          ...createShopWorld(null),
          serve: remote("https://api.example", {
            fetch: async (to, init) => app.request(to, init),
          }),
        };
      },
    });

    expect(found.join("\n")).toContain("folders.get: ");
  });

  test.each([
    [
      new TypeError("fetch failed", { cause: new Error("ECONNREFUSED") }),
      "no answer: fetch failed, ECONNREFUSED",
    ],
    [new Error("aborted"), "no answer: aborted"],
    [{ code: 7 }, 'no answer: {"code":7}'],
  ])(
    "a network that is gone breaks, and does not throw: %o",
    async (reason, code) => {
      const ask = remote(url, {
        fetch: async () => {
          AbortSignal.abort(reason).throwIfAborted();

          return new Response();
        },
      });

      expect(await ask("widget.get", asked)).toEqual({
        http: 503,
        body: { status: "broken", code },
      });
    },
  );

  test("a page of a proxy is no answer", async () => {
    const ask = remote(url, {
      fetch: async () => new Response("<h1>Bad gateway</h1>", { status: 502 }),
    });

    expect(await ask("widget.get", asked)).toEqual({
      http: 502,
      body: {
        status: "broken",
        code: 'no JSON of an answer: "<h1>Bad gateway</h1>"',
      },
    });

    for (const other of [[1], { status: 7 }, null]) {
      const list = remote(url, { fetch: async () => Response.json(other) });

      expect((await list("widget.get", asked)).body.status).toBe("broken");
    }
  });

  test("without a `fetch` it takes the one that is there, over a real network", async () => {
    const heard: unknown[] = [];

    const server = createServer((question, answer) => {
      heard.push([question.method, question.url, question.headers["accord"]]);
      answer.end(JSON.stringify({ status: "ok", value: 1 }));
    });

    server.listen(0, "127.0.0.1");
    await once(server, "listening");

    const address = server.address();

    if (typeof address !== "object" || address === null) {
      throw new Error("It has no address.");
    }

    const ask = remote(`http://127.0.0.1:${address.port}/api`);

    expect(
      await ask("folders.quotes.add", {
        ...asked,
        sent: { version: { app: "ü" } },
      }),
    ).toEqual({ http: 200, body: { status: "ok", value: 1 } });
    expect(heard).toEqual([
      ["POST", "/api/folders/quotes/add", '{"version":{"app":"\\u00fc"}}'],
    ]);

    server.closeAllConnections();
    server.close();
  });
});

test("the first world has to be there", async () => {
  await expect(attack(api, { samples, create: () => null })).rejects.toThrow(
    "Accord: `create` made no world.",
  );
  await expect(stress(api, { samples, create: () => null })).rejects.toThrow(
    "Accord: `create` made no world.",
  );
});

describe("a trial", () => {
  const trial = createTrial(api, { samples, create: createShopWorld });

  test("knows everything that both need, and they say how much", async () => {
    const attacked = await trial.attack({ only: ["widget.get"] });

    expect(attacked.found).toEqual([]);
    expect(attacked.asked).toBeGreaterThan(5);
    expect(attacked.asked).toBeLessThan((await trial.attack()).asked);

    const { found, asked: count } = await trial.stress({
      devices: 2,
      turns: 3,
      loss: 0,
    });

    expect(found).toEqual([]);
    expect(count).toBeLessThan(20);
  });

  test("what the trial itself leaves out stays out, when a command says nothing about it", async () => {
    const small = createTrial(api, {
      samples,
      create: createShopWorld,
      only: ["widget.get"],
      devices: 1,
      turns: 2,
      loss: 0,
    });

    const { asked } = await small.attack({ only: undefined });

    expect(asked).toBeLessThan((await trial.attack()).asked);
    expect(
      Object.keys(
        (await small.stress({ only: undefined, turns: undefined })).operations,
      ),
    ).toEqual(["widget.get"]);
  });

  test("a path that nobody has is a mistake, also when it was typed in a terminal", async () => {
    const only = [pretend<"widget.get">("folders.lost")];

    await expect(trial.attack({ only })).rejects.toThrow(
      'Accord: there is no "folders.lost" in this contract.',
    );
    await expect(trial.stress({ only })).rejects.toThrow(
      'Accord: there is no "folders.lost" in this contract.',
    );
  });
});

test("it can go on for some time, however many questions that are", async () => {
  const start = performance.now();

  const { asked: count, found } = await stress(api, {
    samples,
    create: createShopWorld,
    devices: 2,
    lasts: "1s",
  });

  expect(found).toEqual([]);
  expect(count).toBeGreaterThan(200);
  expect(performance.now() - start).toBeGreaterThan(990);
});
