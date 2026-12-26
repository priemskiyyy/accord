import { hono } from "src/hono/hono";
import { failure, guard, query, request } from "src/index";
import type { Operation } from "src/index";
import { keep, memory, serve } from "src/server";
import type { Store } from "src/server";
import { once, signedIn } from "src/shop/api.fixture";
import { pretend } from "src/shop/pretend.fixture";
import { wait } from "src/testing/store/wait";
import { describe, expect, test, vi } from "vitest";
import { z } from "zod";

const none = z.object({});
const Doc = z.object({ id: z.string(), text: z.string() });

type Next = (gives: object) => Promise<unknown>;

/** A server with one operation, behind HTTP. */
const open = (
  operation: Operation,
  work: (input: unknown) => Promise<unknown>,
  {
    store = memory(),
    guards = {},
  }: { store?: Store<unknown>; guards?: { [name: string]: unknown } } = {},
) => {
  const reported: string[] = [];
  const changed: string[] = [];

  const server = serve(
    { docs: { go: operation } },
    pretend({
      guards: {
        signedIn: async (_: unknown, next: Next) =>
          next({ user: { id: "ada" } }),
        ...keep({ store, who: () => "ada" }),
        ...guards,
      },
      work: { docs: { go: work } },
      report: (error: unknown) => {
        reported.push(
          error instanceof Error ? `${error.name}: ${error.message}` : "",
        );

        return "e1";
      },
      changed: ({ path }: { path: string }) => {
        changed.push(path);
      },
    }),
  );

  const app = hono(server);

  const post = async (text: string, key: string = crypto.randomUUID()) => {
    const answer = await app.request("https://api.example/docs/go", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accord: JSON.stringify({ once: { key } }),
      },
      body: text,
    });

    return { http: answer.status, text: await answer.text() };
  };

  return { post, reported, changed };
};

describe("an input made to hurt", () => {
  test("a long name with many mistakes under it costs little, and is not said back in full", async () => {
    const { post } = open(
      query({
        input: z.object({
          filters: z.record(z.string(), z.array(z.string())),
        }),
        output: none,
        fails: [],
        needs: [signedIn],
      }),
      async () => ({}),
    );

    const name = "k".repeat(16_500);

    const { http, text } = await post(
      JSON.stringify({
        filters: { [name]: Array.from({ length: 4_000 }, () => 0) },
      }),
    );

    expect(http).toBe(422);
    expect(text.length).toBeLessThan(40_000);
  });

  test("something without a bottom is refused, also when an answer would be kept", async () => {
    const { post, reported } = open(
      request({
        input: z.object({ name: z.string() }),
        output: none,
        fails: [],
        needs: [signedIn, once],
      }),
      async () => ({}),
    );

    const deep = `{"name":${"[".repeat(20_000)}${"]".repeat(20_000)}}`;

    expect(await post(deep)).toEqual({
      http: 422,
      text: '{"status":"invalid","fields":{"input":"too_deep"}}',
    });
    expect(reported).toEqual([]);
  });
});

describe("a row that has a `status` of its own", () => {
  const locked = failure("locked", 423);

  const go = request({
    input: none,
    output: Doc,
    fails: [locked],
    needs: [signedIn, once],
  });

  test("is no refusal by accident, and nobody hears one", async () => {
    const { post, reported, changed } = open(go, async () => ({
      id: "1",
      text: "x",
      status: "locked",
    }));

    expect(await post("{}")).toEqual({
      http: 500,
      text: '{"status":"broken","code":"e1"}',
    });
    expect(changed).toEqual([]);
    expect(reported).toEqual([
      'Error: Accord: the work of "docs.go" answered with `id`, `text` and the status "locked". That is a good answer and a refusal at once. Take `status` out of the row, or answer with the refusal alone.',
    ]);
  });

  test("a refusal may carry more than the contract says, and it stays behind", async () => {
    const { post, reported } = open(go, async () => ({
      status: "locked",
      by: "somebody",
      id: "1",
    }));

    expect(await post("{}")).toEqual({
      http: 423,
      text: '{"status":"locked"}',
    });
    expect(reported).toEqual([]);
  });

  test("a refusal of an operation that answers with nothing is one", async () => {
    const { post } = open({ ...go, output: none }, async () => ({
      status: "locked",
      by: "somebody",
    }));

    expect((await post("{}")).http).toBe(423);
  });
});

test("what JSON cannot write breaks before it is saved, and is reported", async () => {
  const kept: string[] = [];
  const store = memory();

  const { post, reported, changed } = open(
    request({
      input: none,
      output: z.object({ count: z.any() }),
      fails: [],
      needs: [signedIn, once],
    }),
    async () => ({ count: 5n }),
    {
      store: {
        ...store,
        once: async (one, work) => {
          const said = await store.once(one, work);

          kept.push(said.status);

          return said;
        },
      },
    },
  );

  const key = crypto.randomUUID();

  expect(await post("{}", key)).toEqual({
    http: 500,
    text: '{"status":"broken","code":"e1"}',
  });
  expect(await post("{}", key)).toMatchObject({ http: 500 });
  expect(kept).toEqual(["done", "done"]);
  expect(reported).toHaveLength(2);
  expect(reported[0]).toContain("BigInt");
  expect(changed).toEqual([]);
});

describe("a strict schema", () => {
  test("of the data of a failure does not stumble over its `status`", async () => {
    const { post, reported } = open(
      request({
        input: none,
        output: none,
        fails: [failure("full", 409, z.strictObject({ most: z.int() }))],
        needs: [signedIn],
      }),
      async () => ({ status: "full", most: 5 }),
    );

    expect(await post("{}")).toEqual({
      http: 409,
      text: '{"status":"full","most":5}',
    });
    expect(reported).toEqual([]);
  });

  test("of what a guard reads does not stumble over the rest of the input", async () => {
    const mine = guard("mine", {
      after: [signedIn],
      reads: z.strictObject({ id: z.string() }),
    });

    const read: unknown[] = [];

    const { post } = open(
      request({
        input: Doc,
        output: none,
        fails: [],
        needs: [signedIn, mine],
      }),
      async () => ({}),
      {
        guards: {
          mine: async ({ input }: { input: unknown }, next: Next) => {
            read.push(input);

            return next({});
          },
        },
      },
    );

    expect((await post('{"id":"1","text":"x"}')).http).toBe(200);
    expect(read).toEqual([{ id: "1" }]);
  });
});

test("a store may do the work anew when nothing of it was saved", async () => {
  const store = memory();
  const done: string[] = [];

  const { post, reported } = open(
    request({
      input: none,
      output: z.object({ turn: z.int() }),
      fails: [],
      needs: [signedIn, once],
    }),
    async () => {
      done.push("work");

      return { turn: done.length };
    },
    {
      store: {
        ...store,
        // As D1 does when somebody else was quicker.
        once: (one, work) =>
          store.once(one, async (tx) => {
            await work(tx);

            return work(tx);
          }),
      },
    },
  );

  expect(await post("{}")).toEqual({
    http: 200,
    text: '{"status":"ok","value":{"turn":2}}',
  });
  expect(reported).toEqual([]);
});

describe("whoever has to hear of a write", () => {
  const hurried = guard("hurried", {
    after: [signedIn],
    fails: [failure("later", 503)],
  });

  const go = request({
    input: none,
    output: none,
    fails: [],
    needs: [signedIn, hurried, once],
  });

  const impatient = async (_: unknown, next: Next) =>
    Promise.race([next({}), wait(10).then(() => ({ status: "later" }))]);

  test("hears of it, also when a guard has said no before it was over", async () => {
    const { post, changed } = open(
      go,
      async () => {
        await wait(40);

        return {};
      },
      { guards: { hurried: impatient } },
    );

    expect((await post("{}")).text).toBe('{"status":"later"}');
    expect(changed).toEqual([]);
    await vi.waitFor(() => {
      expect(changed).toEqual(["docs.go"]);
    });
  });

  test("hears nothing when it could not be saved", async () => {
    const store = memory();

    const { post, changed, reported } = open(go, async () => ({}), {
      guards: { hurried: async (_: unknown, next: Next) => next({}) },
      store: {
        ...store,
        once: async (one, work) => {
          await store.once(one, work);

          throw new Error("no room left");
        },
      },
    });

    expect((await post("{}")).http).toBe(500);
    expect(reported).toEqual(["Error: no room left"]);
    expect(changed).toEqual([]);
  });
});

test("two guards with one name are a mistake, as one half would answer for both", () => {
  const byFolder = guard("mine", {
    after: [signedIn],
    reads: z.object({ id: z.string() }),
    fails: [failure("folderNotFound", 404)],
  });

  const byQuote = guard("mine", {
    after: [signedIn],
    reads: z.object({ id: z.string() }),
    fails: [failure("quoteNotFound", 404)],
  });

  const byFolders = query({
    input: Doc,
    output: none,
    fails: [],
    needs: [signedIn, byFolder],
  });

  const byQuotes = query({
    input: Doc,
    output: none,
    fails: [],
    needs: [signedIn, byQuote],
  });

  const start = (one: Operation, other: Operation) =>
    serve(
      { folders: { get: one }, quotes: { get: other } },
      pretend({
        guards: { signedIn: () => {}, mine: () => {} },
        work: {
          folders: { get: async () => ({}) },
          quotes: { get: async () => ({}) },
        },
      }),
    );

  expect(() => start(byFolders, byQuotes)).toThrow(
    'Accord: "folders.get" and "quotes.get" have two guards with the name "mine" that are not the same. One half would answer for both, so give them two names.',
  );

  expect(() => start(byFolders, byFolders)).not.toThrow();
});
