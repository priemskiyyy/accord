// What somebody writes who has no bundler: every entry of every package, from a file that Node runs as it is.
import { drizzle } from "@priemskiyyy/accord-postgres/drizzle";
import { kysely } from "@priemskiyyy/accord-postgres/kysely";
import { pg } from "@priemskiyyy/accord-postgres/pg";
import { d1, schema as schemaOfD1 } from "@priemskiyyy/accord-d1";
import { postgres, schema } from "@priemskiyyy/accord-postgres";
import { anyone, query } from "@priemskiyyy/accord";
import { createClient, createRefs } from "@priemskiyyy/accord/client";
import { serve as serveEffect } from "@priemskiyyy/accord/effect";
import { once } from "@priemskiyyy/accord/guards";
import { hono } from "@priemskiyyy/accord/hono";
import { useOne } from "@priemskiyyy/accord/react";
import { memory, serve } from "@priemskiyyy/accord/server";
import type { Work } from "@priemskiyyy/accord/server";
import { tanstack } from "@priemskiyyy/accord/tanstack";
import { attack } from "@priemskiyyy/accord/testing";
import { list } from "@priemskiyyy/accord/tools";
import { z } from "zod";

const api = {
  words: {
    hello: query({
      input: z.object({ name: z.string().min(1) }),
      output: z.object({ text: z.string() }),
      fails: [],
      needs: [anyone],
    }),
  },
};

const work: Work<typeof api> = {
  words: { hello: async ({ name }) => ({ text: `hello ${name}` }) },
};

const server = serve(api, { guards: {}, work });
const app = hono(server);
const network = { isThere: true };

const client = createClient<typeof api>({
  url: "http://words.test",
  wait: async () => {},
  fetch: async (url, init) => {
    if (!network.isThere) {
      throw new TypeError("fetch failed");
    }

    return app.request(url.replace("http://words.test", ""), init);
  },
});

const { words } = createRefs(api);
const good = await client.ask(words.hello, { name: "Ada" });
const bad = await client.ask(words.hello, { name: "" });

network.isThere = false;

const gone = await client.ask(words.hello, { name: "Ada" });

const { found } = await attack(api, {
  create: () => ({
    serve: server,
    ada: null,
    bob: null,
    headersOf: () => new Headers(),
  }),
  samples: { words: { hello: () => ({ name: "Ada" }) } },
  shared: ["words.hello"],
});

const response = await app.request("/words/hello", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ name: "Bob" }),
});

for (const one of [
  d1,
  drizzle,
  kysely,
  list,
  memory,
  once,
  pg,
  postgres,
  serveEffect,
  tanstack,
  useOne,
]) {
  if (typeof one !== "function") {
    throw new Error("An entry has lost something.");
  }
}

if (!schema.includes("accord_once") || !schemaOfD1.includes("accord_once")) {
  throw new Error("A schema has lost its tables.");
}

console.log(
  [
    good.status === "ok" ? `ok ${good.value.text}` : good.status,
    bad.status === "invalid" ? `invalid ${Object.keys(bad.fields)}` : "",
    gone.status === "stopped" ? `stopped ${gone.why}` : gone.status,
    response.status,
    found.length === 0 ? "nothing found" : found.join(),
  ].join(" | "),
);
