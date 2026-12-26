import { serve as listen } from "@hono/node-server";
import { hono } from "@priemskiyyy/accord/hono";
import { serve } from "@priemskiyyy/accord/server";
import { Hono } from "hono";
import { api } from "@/api/api";
import { createGuards } from "@/server/createGuards";
import { createShelf } from "@/server/createShelf";
import { createWork } from "@/server/createWork";

const port = Number.parseInt(process.env["PORT"] ?? "4600", 10);
const shelf = createShelf();

shelf.signUp("ada");
shelf.signUp("bob");

const server = serve(api, {
  guards: createGuards(shelf),
  work: createWork(shelf),
});

// The web app stands at another address while it is worked on.
const origins = (process.env["ORIGINS"] ?? "http://localhost:4601").split(",");
const app = new Hono().route("/api", hono(server, { origins }));

listen({ fetch: app.fetch, port }, () => {
  process.stdout.write(`The shop is open on http://localhost:${port}/api\n`);
});
