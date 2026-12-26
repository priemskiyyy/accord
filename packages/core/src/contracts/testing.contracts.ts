import { QueryClient } from "@tanstack/react-query";
import { createRefs } from "src/client";
import type { Equal } from "src/contracts/equal.fixture";
import { api } from "src/shop/api.fixture";
import { createShopWorld as create } from "src/shop/createShopWorld.fixture";
import { samples } from "src/shop/samples.fixture";
import { tanstack } from "src/tanstack";
import { createMockApi, createMockClient, stress } from "src/testing";
import type { Make, MockEvery } from "src/testing";

declare const make: Make;

const { folders } = createRefs(api);
const mock = createMockApi(api, { make });

const get = mock.on(folders.get);

get.answer({ status: "folderNotFound" });
get.answer({ status: "signedOut" });
get.answer({ status: "stopped", why: "offline" });
get.answer(null);

// @ts-expect-error a failure of another operation
get.answer({ status: "folderLimit" });

// @ts-expect-error it lacks how many there may be
mock.on(folders.create).answer({ status: "folderLimit" });

// @ts-expect-error the answer lacks the revision
get.answer({ status: "ok", value: { id: "folder_1", name: "One" } });

// @ts-expect-error nobody can say `invalid`: what is wrong with an input is in the contract
get.answer({ status: "invalid" });

get.answer(({ id }) => {
  if (id === "folder_1") {
    return { status: "folderNotFound" };
  }

  return null;
});

// @ts-expect-error a failure of another operation
get.answer(({ id }) => {
  if (id === "folder_1") {
    return { status: "folderLimit" };
  }

  return null;
});

// @ts-expect-error the input has no name
get.answer(({ name }) => name);

// @ts-expect-error a folder has a revision
get.put({ id: "folder_1", name: "One" });

true satisfies Equal<
  ReturnType<ReturnType<typeof mock.on<typeof folders.get.operation>>["asked"]>,
  { id: string }[]
>;

true satisfies Equal<
  keyof MockEvery<typeof folders.get.operation>,
  "ok" | "signedOut" | "folderNotFound" | "stopped"
>;

createMockClient(api, { make, refused: { signedOut: () => {} } });

// @ts-expect-error nobody said what the app does when somebody is signed out
createMockClient(api, { make });

// @ts-expect-error a mock has no address
createMockClient(api, { make, refused: { signedOut: () => {} }, url: "" });

createMockClient(api, {
  make,
  refused: { signedOut: () => {} },
  who: () => "ada",
  cache: tanstack({ client: new QueryClient() }),
});

// @ts-expect-error a cache has to know whose it is, in a test as well
createMockClient(api, {
  make,
  refused: { signedOut: () => {} },
  cache: tanstack({ client: new QueryClient() }),
});

export const stressed = async () => [
  await stress(api, { samples, create, only: ["folders.create"], turns: 5 }),

  // @ts-expect-error no operation has this path
  await stress(api, { samples, create, only: ["folders.make"] }),

  // @ts-expect-error no operation has this path
  await stress(api, { samples, create, forgets: ["bin.empty"] }),

  // @ts-expect-error a patience has a unit
  await stress(api, { samples, create, patience: 5 }),

  // @ts-expect-error there is no example for the other operations
  await stress(api, { samples: { widget: samples.widget }, create }),
];

true satisfies Equal<Awaited<ReturnType<typeof stress>>["found"], string[]>;
