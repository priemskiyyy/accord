import { QueryClient } from "@tanstack/react-query";
import { createClient } from "src/client";
import type { Client, ClientOptions } from "src/client";
import { hono } from "src/hono";
import { serve } from "src/server";
import { api } from "src/shop/api.fixture";
import type { Api } from "src/shop/api.fixture";
import { createGuards } from "src/shop/createGuards.fixture";
import { createWork } from "src/shop/createWork.fixture";
import { createWorld } from "src/shop/createWorld.fixture";
import "src/shop/registered.fixture";
import { tanstack } from "src/tanstack";

type Send = (url: string, init: RequestInit) => Promise<Response>;

/** The whole way: a phone with the real TanStack Query, HTTP, and the shop behind it. */
export const createShopApp = () => {
  const world = createWorld();
  const phones: Client[] = [];
  const heard: string[] = [];
  const reported: unknown[] = [];

  const app = hono(
    serve(api, {
      guards: createGuards(world),
      work: createWork(world),
      report: () => "e1",
      changed: ({ path, isGone }) => {
        for (const phone of phones) {
          phone.heard({ path, isGone });
        }
      },
    }),
  );

  const send: Send = async (url, init) => app.request(url, init);

  const createPhone = ({
    bend = (one) => one,
    isListening = false,
    ...options
  }: {
    /** Stands between the phone and the server, and does what networks do. */
    bend?: (send: Send) => Send;
    isListening?: boolean;
  } & Partial<ClientOptions<Api>> = {}) => {
    const state: { who: string | null } = { who: "ada" };
    const queries = new QueryClient();

    const client = createClient<Api>({
      url: "https://api.example",
      who: () => state.who,
      headers: () => ({ authorization: state.who ?? "nobody" }),
      guards: {
        plan: {
          ask: (needed) => {
            if (world.users.get("ada")?.plan === needed) {
              return undefined;
            }

            return { status: "planNeeded", plan: needed };
          },
        },
      },
      refused: {
        signedOut: () => {
          heard.push("to sign in");
        },
      },
      cache: tanstack({ client: queries }),
      fetch: bend(send),
      wait: async () => {},
      report: (error) => {
        reported.push(error);
      },
      ...options,
    });

    if (isListening) {
      phones.push(client);
    }

    return { client, queries, state };
  };

  return { world, heard, reported, send, createPhone };
};
