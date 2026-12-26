import { Hono } from "hono";
import { hono } from "src/hono";
import type { Asked } from "src/index";
import { serve } from "src/server";
import { api } from "src/shop/api.fixture";
import { createGuards } from "src/shop/createGuards.fixture";
import { createWork } from "src/shop/createWork.fixture";
import { createWorld } from "src/shop/createWorld.fixture";
import { describe, expect, test } from "vitest";

const APP = "https://app.example";
const API = "https://api.example";
const ADA = '{"id":"folder_ada"}';

/** The body as the test compares it. */
const readBody = (text: string): unknown => {
  if (text.startsWith("{")) {
    return JSON.parse(text);
  }

  return text;
};

const createApp = (options?: Parameters<typeof hono>[1]) => {
  const world = createWorld();
  const asked: (Asked & { path: string })[] = [];

  const server = serve(api, {
    guards: createGuards(world),
    work: createWork(world),
    report: () => "e1",
  });

  const app = new Hono().route(
    "/api",
    hono(
      (path, one) => {
        asked.push({ path, ...one });

        return server(path, one);
      },
      { origins: [APP], ...options },
    ),
  );

  const post = async (
    path: string,
    body: BodyInit | null,
    headers: { [name: string]: string } = {},
  ) => {
    const answer = await app.request(`${API}/api/${path}`, {
      method: "POST",
      body,
      headers: {
        "content-type": "application/json",
        authorization: "ada",
        ...headers,
      },
    });

    return {
      http: answer.status,
      headers: answer.headers,
      body: readBody(await answer.text()),
    };
  };

  return { app, post, asked, world };
};

test("an operation is an address, and a secret of the row never leaves", async () => {
  const { post } = createApp();
  const { http, body, headers } = await post("folders/get", ADA);

  expect({ http, body }).toEqual({
    http: 200,
    body: {
      status: "ok",
      value: { id: "folder_ada", name: "First", revision: 1 },
    },
  });

  expect(headers.get("content-type")).toBe("application/json; charset=utf-8");
  expect(headers.get("cache-control")).toBe("no-store");
  expect(headers.get("x-content-type-options")).toBe("nosniff");
});

test("what the guards are sent comes in one header", async () => {
  const { post, asked } = createApp();
  const key = "00000000-0000-4000-8000-000000000001";

  const { http } = await post("folders/create", '{"name":"x"}', {
    accord: JSON.stringify({ once: { key } }),
  });

  expect(http).toBe(200);
  expect(asked[0]?.sent).toEqual({ once: { key } });
});

describe("each operation has one address", () => {
  test.each([
    "folders.get",
    "folders%2Fget",
    "folders%2eget",
    "folders//get",
    "folders/get/",
    "folders/get/x",
    "folders",
    "constructor",
    "__proto__/toString",
    "toString/call",
    "",
  ])("not %s", async (path) => {
    const { post } = createApp();

    expect((await post(path, ADA)).http).toBe(404);
  });

  test("and it is asked with POST alone", async () => {
    const { app } = createApp();

    for (const method of ["GET", "HEAD", "PUT", "DELETE", "PATCH"]) {
      const { status } = await app.request(`${API}/api/folders/list`, {
        method,
        headers: { "content-type": "application/json", authorization: "ada" },
      });

      expect([method, status]).toEqual([method, 404]);
    }
  });
});

describe("a page of another address", () => {
  test("is refused, and nothing is done", async () => {
    const { post, world } = createApp();

    expect(
      await post("folders/delete", ADA, { origin: "https://evil.example" }),
    ).toMatchObject({ http: 403, body: { status: "stopped", why: "origin" } });

    expect((await post("folders/delete", ADA, { origin: "null" })).http).toBe(
      403,
    );

    expect(world.folders.has("folder_ada")).toBe(true);
  });

  test("may ask when it was named, and may read the answer", async () => {
    const { post } = createApp();
    const { http, headers } = await post("folders/get", ADA, { origin: APP });

    expect(http).toBe(200);
    expect(headers.get("access-control-allow-origin")).toBe(APP);
    expect(headers.get("access-control-allow-credentials")).toBe("true");
    expect(headers.get("vary")).toBe("origin");
  });

  test("may read a refusal as well", async () => {
    const { post } = createApp();
    const { http, headers } = await post("folders/get", "{", { origin: APP });

    expect(http).toBe(400);
    expect(headers.get("access-control-allow-origin")).toBe(APP);
  });

  test("of our own is always allowed, also behind a proxy", async () => {
    const { post } = createApp();

    expect((await post("folders/get", ADA, { origin: API })).http).toBe(200);

    expect(
      (
        await post("folders/get", ADA, {
          origin: "https://behind.example",
          "sec-fetch-site": "same-origin",
        })
      ).http,
    ).toBe(200);

    expect(
      (
        await post("folders/get", ADA, {
          origin: "https://evil.example",
          "sec-fetch-site": "same-site",
        })
      ).http,
    ).toBe(403);
  });

  test("asks first whether it may", async () => {
    const { app } = createApp();

    const ask = (origin: string, headers?: string) =>
      app.request(`${API}/api/folders/get`, {
        method: "OPTIONS",
        headers: {
          origin,
          "access-control-request-method": "POST",
          ...(headers === undefined
            ? {}
            : { "access-control-request-headers": headers }),
        },
      });

    const yes = await ask(APP, "content-type,accord,authorization");

    expect(yes.status).toBe(204);

    expect(Object.fromEntries(yes.headers)).toMatchObject({
      "access-control-allow-origin": APP,
      "access-control-allow-methods": "POST",
      "access-control-allow-headers": "content-type,accord,authorization",
      "access-control-max-age": "3600",
    });

    expect((await ask(APP)).headers.get("access-control-allow-headers")).toBe(
      "content-type, accord",
    );

    const no = await ask("https://evil.example");

    expect(no.status).toBe(403);
    expect(no.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("what is no input", () => {
  test.each([
    ["a form", "a=1", { "content-type": "application/x-www-form-urlencoded" }],
    ["a text", ADA, { "content-type": "text/plain" }],
    ["something like JSON", ADA, { "content-type": "application/jsonp" }],
  ])("%s", async (_, body, headers) => {
    const { post } = createApp();

    expect(await post("folders/get", body, headers)).toMatchObject({
      http: 415,
      body: { status: "invalid", fields: { input: "not_json" } },
    });
  });

  test("something without a name", async () => {
    const { app } = createApp();

    const { status } = await app.request(`${API}/api/folders/get`, {
      method: "POST",
      body: new TextEncoder().encode(ADA),
    });

    expect(status).toBe(415);
  });

  test("rubbish", async () => {
    const { post, asked } = createApp();
    const text = new TextEncoder();

    const bodies = [
      "{",
      "",
      null,
      new Uint8Array([...text.encode('{"id":"a'), 0xff, ...text.encode('"}')]),
      new Uint8Array([...text.encode('{"id":"a"}'), 0xe2]),
    ];

    for (const body of bodies) {
      expect(await post("folders/get", body)).toMatchObject({
        http: 400,
        body: { status: "invalid", fields: { input: "not_json" } },
      });
    }

    expect(asked).toEqual([]);
  });

  test("a header that is none", async () => {
    const { post } = createApp();

    for (const accord of ["{", "null", "[]", "1"]) {
      expect(await post("folders/get", ADA, { accord })).toMatchObject({
        http: 400,
        body: { status: "invalid", fields: { accord: "not_json" } },
      });
    }
  });

  test("letters of more than one byte, cut anywhere, are read well", async () => {
    const { app, world } = createApp();

    const bytes = new TextEncoder().encode(
      JSON.stringify({ id: "folder_ada", name: "Grüße \u{1F44B}" }),
    );

    const body = new ReadableStream({
      start: (stream) => {
        for (const byte of bytes) {
          stream.enqueue(new Uint8Array([byte]));
        }

        stream.close();
      },
    });

    const { status } = await app.request(`${API}/api/folders/rename`, {
      method: "POST",
      body,
      headers: { "content-type": "application/json", authorization: "ada" },
      ...{ duplex: "half" },
    });

    expect(status).toBe(200);
    expect(world.folders.get("folder_ada")?.name).toBe("Grüße \u{1F44B}");
  });
});

describe("too much", () => {
  test("is refused, and the limit can be another one", async () => {
    const big = JSON.stringify({ id: "x".repeat(100_000) });

    expect(await createApp().post("folders/get", big)).toMatchObject({
      http: 413,
      body: { status: "invalid", fields: { input: "too_big" } },
    });

    expect((await createApp({ most: 10 }).post("folders/get", ADA)).http).toBe(
      413,
    );

    expect(
      (await createApp({ most: 200_000 }).post("folders/get", big)).http,
    ).toBe(422);
  });

  test("is not even read to the end", async () => {
    const { app } = createApp();
    let given = 0;

    const body = new ReadableStream({
      pull: (stream) => {
        given += 1;
        stream.enqueue(new Uint8Array(1_024).fill(120));

        if (given > 5_000) {
          stream.close();
        }
      },
    });

    const { status } = await app.request(`${API}/api/folders/get`, {
      method: "POST",
      body,
      headers: { "content-type": "application/json", authorization: "ada" },
      ...{ duplex: "half" },
    });

    expect(status).toBe(413);
    expect(given).toBeLessThan(80);
  });
});

test("the server hears when whoever asked goes away", async () => {
  const { app, asked } = createApp();
  const controller = new AbortController();

  await app.request(
    new Request(`${API}/api/folders/get`, {
      method: "POST",
      body: ADA,
      headers: { "content-type": "application/json" },
      signal: controller.signal,
    }),
  );

  expect(asked[0]?.signal?.aborted).toBe(false);
  controller.abort();
  expect(asked[0]?.signal?.aborted).toBe(true);
});
