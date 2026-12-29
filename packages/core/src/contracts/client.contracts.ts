import type { QueryClient } from "@tanstack/react-query";
import { createClient } from "src/client";
import type {
  Checked,
  Client,
  Ref,
  RefsOf,
  RefusalOf,
  Said,
  Stopped,
} from "src/client";
import type { Equal } from "src/contracts/equal.fixture";
import { version } from "src/guards";
import { anyone, guard, query } from "src/index";
import { useOne, usePages, useSend } from "src/react";
import type { Asked, PagesAsked, Send } from "src/react";
import type { Api } from "src/shop/api.fixture";
import "src/shop/registered.fixture";
import { createOptions, createPagesOptions } from "src/tanstack";
import type { Shown } from "src/tanstack";
import { match } from "ts-pattern";
import { z } from "zod";

type Refs = RefsOf<Api>;
type Create = Api["folders"]["create"];
type List = Api["folders"]["quotes"]["list"];

declare const client: Client;
declare const queries: QueryClient;
declare const refs: Refs;

// What an app hears. `signedOut` is registered, so it is answered in one place and no screen sees it.

true satisfies Equal<
  Said<Create>["status"],
  | "ok"
  | "folderLimit"
  | "planNeeded"
  | "underWay"
  | "keyReused"
  | "limited"
  | "invalid"
  | "stopped"
>;

true satisfies Equal<
  RefusalOf<Create>["status"],
  "planNeeded" | "underWay" | "keyReused" | "limited"
>;

true satisfies Equal<
  Stopped["why"],
  "offline" | "broken" | "unknown" | "answered"
>;

true satisfies Equal<
  Extract<Stopped, { why: "answered" }>["code"],
  "signedOut"
>;

true satisfies Equal<Checked<Create>["status"], "ok" | "invalid">;

// Every answer has its own fields, and a match without one of them does not compile.

export const words = (said: Said<Create>) =>
  match(said)
    .with({ status: "ok" }, ({ value }) => value.name)
    .with({ status: "folderLimit" }, ({ most }) => `${most}`)
    .with({ status: "planNeeded" }, ({ plan }) => plan)
    .with({ status: "underWay" }, { status: "keyReused" }, () => "")
    .with({ status: "limited" }, () => "")
    .with({ status: "invalid" }, ({ fields }) => fields.name)
    .with({ status: "stopped" }, ({ why }) => why)
    .exhaustive();

export const forgotten = (said: Said<Create>) =>
  match(said)
    .with({ status: "ok" }, ({ value }) => value.name)
    .with({ status: "planNeeded" }, ({ plan }) => plan)
    .with({ status: "underWay" }, { status: "keyReused" }, () => "")
    .with({ status: "limited" }, () => "")
    .with({ status: "invalid" }, ({ fields }) => fields.name)
    .with({ status: "stopped" }, ({ why }) => why)
    // @ts-expect-error nobody has said what happens at the limit
    .exhaustive();

export const looked = (said: Said<Create>) =>
  // @ts-expect-error there is a value only when it went well
  said.value;

// What is sent.

export const sent = async () => {
  await client.ask(refs.folders.create, { name: "New" });
  // @ts-expect-error the name is missing
  await client.ask(refs.folders.create, {});
  // @ts-expect-error a folder has no colour
  await client.ask(refs.folders.create, { name: "New", color: "red" });
  // @ts-expect-error it is a folder of operations and none itself
  await client.ask(refs.folders, {});

  const folder = await queries.query(
    createOptions(client, refs.folders.get, { id: "folder_1" }),
  );

  true satisfies Equal<
    typeof folder,
    { id: string; name: string; revision: number }
  >;

  // @ts-expect-error the id is missing
  createOptions(client, refs.folders.get, {});
  createPagesOptions(client, refs.folders.quotes.list, { id: "folder_1" });
  createPagesOptions(client, refs.folders.quotes.list, {
    id: "folder_1",
    // @ts-expect-error where the next part begins is not the business of an app
    cursor: "2",
  });
};

// What a client has to be told.

const minimum = { url: "" };

const signedOut = () => {};

createClient<Api>({ ...minimum, refused: { signedOut } });
// @ts-expect-error `signedOut` is registered, and nobody answers it
createClient<Api>(minimum);
createClient<Api>({
  ...minimum,
  refused: { signedOut },
  // @ts-expect-error there is no such guard in this contract
  guards: { plann: { ask: () => undefined } },
});
createClient<Api>({
  ...minimum,
  refused: { signedOut },
  guards: {
    plan: {
      ask: (needed) => {
        true satisfies Equal<typeof needed, "pro">;

        return { status: "planNeeded", plan: needed };
      },
    },
  },
});
createClient<Api>({
  ...minimum,
  refused: { signedOut },
  // @ts-expect-error this guard never says that
  guards: { plan: { ask: () => ({ status: "limited" }) } },
});

createClient<Api>({
  ...minimum,
  refused: { signedOut },
  createKey: () => "write_01h455vb4pex5vsknk084sn02q",
});
createClient<Api>({
  ...minimum,
  refused: { signedOut },
  // @ts-expect-error a key is text
  createKey: () => 1,
});
createClient<Api>({
  ...minimum,
  refused: { signedOut },
  // @ts-expect-error nobody waits for a key
  createKey: async () => "write_1",
});

const none = z.object({});

const door = guard("door", {
  isDoor: true,
  sends: z.object({ id: z.string() }),
});

const told = {
  get: query({
    input: none,
    output: none,
    fails: [],
    needs: [door, version],
  }),
};

type Told = typeof told;

createClient<Told>({
  ...minimum,
  refused: {
    // @ts-expect-error nothing in this contract says it
    signedOut,
  },
  guards: {
    door: { send: () => ({ id: "1" }) },
    version: { send: () => ({ app: "1.0.0" }) },
  },
});
createClient<Told>({
  ...minimum,
  // @ts-expect-error the server reads what `version` hears, and the app does not say it
  guards: { door: { send: () => ({ id: "1" }) } },
});

// What a screen sees.

true satisfies Equal<
  Shown<Create>["status"],
  Said<Create>["status"] | "pending"
>;

export const seen = (
  quotes: PagesAsked<List>,
  folder: Asked<Api["folders"]["get"]>,
) => {
  if (quotes.status === "ok") {
    true satisfies Equal<
      typeof quotes.value,
      { id: string; text: string; mood: "calm" | "brave" | "unknown" }[]
    >;
  }

  if (folder.status === "ok") {
    true satisfies Equal<
      typeof folder.value,
      { id: string; name: string; revision: number }
    >;
  }

  // @ts-expect-error it may still be loading
  return folder.value;
};

export const pressed = async (rename: Send<Api["folders"]["rename"]>) => {
  // @ts-expect-error the id is missing
  await rename({ name: "New" });

  return rename({ id: "folder_1", name: "New" });
};

/** Two operations stay two, though they look alike. */
export const other = (ref: Ref<Api["folders"]["get"]>) =>
  // @ts-expect-error a folder is no number of folders
  ref satisfies Ref<Api["widget"]["get"]>;

export const free = query({
  input: none,
  output: none,
  fails: [],
  needs: [anyone],
});

// Every kind of operation has its own hook, and the wrong one would ask the server again and again.

export const mixed = [
  // @ts-expect-error a request is no query: each look at it would delete once more
  createOptions(client, refs.folders.delete, { id: "folder_1" }),
  // @ts-expect-error a long list comes in parts
  createOptions(client, refs.folders.quotes.list, { id: "folder_1" }),
  // @ts-expect-error this list comes whole
  createPagesOptions(client, refs.folders.list, {}),
];

export const useMixed = () => {
  // @ts-expect-error a request is no query
  useOne(refs.folders.delete, { id: "folder_1" });
  // @ts-expect-error a long list comes in parts
  useOne(refs.folders.quotes.list, { id: "folder_1" });
  // @ts-expect-error this list comes whole
  usePages(refs.folders.list, {});
  // @ts-expect-error a query changes nothing
  useSend(refs.folders.list);
};

export const shared = [
  // @ts-expect-error a cache that does not know whose it is shows one person what another one has left
  createClient<Api>({
    url: "",
    refused: { signedOut: () => {} },
    cache: { begin: () => () => {}, heard: () => {} },
  }),
  createClient<Api>({
    url: "",
    refused: { signedOut: async () => {} },
    who: () => null,
    cache: { begin: () => () => {}, heard: () => {} },
  }),
];
