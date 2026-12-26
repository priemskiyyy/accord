import { readFile } from "node:fs/promises";
import { Miniflare } from "miniflare";
import { schema } from "src/schema";
import { z } from "zod";

const MAIN = "worker.mjs";

/** The runtime of Cloudflare on this machine, with an empty D1 in it and the app of `worker.fixture.ts`. */
export const openWorkerd = async () => {
  const { WORKER: file } = process.env;

  if (file === undefined) {
    throw new Error("WORKER is not set. `scripts/vitest-workerd.mjs` sets it.");
  }

  const worker = await readFile(file, "utf8");

  const miniflare = new Miniflare({
    workers: [
      {
        config: {
          name: "accord",
          compatibilityDate: "2026-12-01",
          manifest: {
            mainModule: MAIN,
            modulesRoot: "/",
            modules: {
              [MAIN]: {
                type: "esm",
                contents: worker,
              },
            },
          },
          env: { DB: { type: "d1", id: "DB" } },
        },
      },
    ],
  });

  const db = await miniflare.getD1Database("DB");

  await db.exec(schema);
  // A migration may run twice.
  await db.exec(schema);
  await db.exec("create table rows (text text not null)");

  return {
    db,
    /** Asks the app. */
    send: async (url: string, init: RequestInit) => {
      const headers = Object.fromEntries(new Headers(init.headers));
      const { method = "GET", body } = init;

      const answer = await miniflare.dispatchFetch(url, {
        method,
        headers,
        body: z.string().parse(body),
      });

      return new Response(await answer.text(), {
        status: answer.status,
        headers: Object.fromEntries(answer.headers),
      });
    },
    close: () => miniflare.dispose(),
  };
};
