import { serve as listen } from "@hono/node-server";
import { hono } from "@priemskiyyy/accord/hono";
import { serve } from "@priemskiyyy/accord/server";
import { createTrial, refuseWith, remote } from "@priemskiyyy/accord/testing";
import type { World } from "@priemskiyyy/accord/testing";
import { api } from "@/api/api";
import { createGuards } from "@/server/createGuards";
import { createShelf } from "@/server/createShelf";
import { createWork } from "@/server/createWork";

type Person = { id: string; folder: string };

/** Opens the shop on a port that is free, behind its real HTTP. */
const open = async (server: ReturnType<typeof serve>) => {
  const app = hono(server);

  return new Promise<{ url: string; close: () => void }>((resolve) => {
    const running = listen({ fetch: app.fetch, port: 0 }, ({ port }) => {
      resolve({
        url: `http://localhost:${port}`,
        close: () => {
          running.close();
        },
      });
    });
  });
};

/** `accord attack` and `accord stress` run this. */
export default createTrial(api, {
  create: async (force): Promise<World<Person>> => {
    const shelf = createShelf();
    const guards = refuseWith(createGuards(shelf), force);
    const work = createWork(shelf);
    const { url, close } = await open(serve(api, { guards, work }));

    return {
      ada: shelf.signUp("ada"),
      bob: shelf.signUp("bob"),
      headersOf: (person) =>
        new Headers(
          person === null ? {} : { authorization: `Bearer ${person.id}` },
        ),
      serve: remote(url),
      close,
    };
  },
  sends: { version: { app: "1.0.0" } },
  samples: {
    folders: {
      list: () => ({}),
      get: ({ folder }) => ({ id: folder }),
      create: () => ({ name: "New" }),
      rename: ({ folder }) => ({ id: folder, name: "Other" }),
      delete: ({ folder }) => ({ id: folder }),
      quotes: {
        list: ({ folder }) => ({ id: folder }),
        add: ({ folder }) => ({ id: folder, text: "Be brave" }),
      },
    },
    widget: { get: () => ({}) },
  },
});
