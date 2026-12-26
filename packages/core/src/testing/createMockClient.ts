import { buildClient } from "src/client/buildClient";
import type { Client } from "src/client/types/Client";
import type { RuntimeClientOptions } from "src/client/types/internal/RuntimeClientOptions";
import type { Tree } from "src/contract/types/Tree";
import { list } from "src/contract/utils/list";
import { createMockApi } from "src/testing/createMockApi";
import type { MockApi } from "src/testing/types/MockApi";
import type { MockApiOptions } from "src/testing/types/MockApiOptions";
import type { MockClientOptions } from "src/testing/types/MockClientOptions";

/**
 * The real client on a mock of the whole API: `{ client, mock }`. A test of a screen goes through everything that is there in the app, but for the network.
 *
 * @example
 * ```ts
 * const { client, mock } = createMockClient(api, {
 *   make: faux.scene().make,
 *   cache: tanstack({ client: queryClient }),
 * });
 *
 * mock.on(folders.rename).answer({ status: "planNeeded", plan: "pro" });
 * ```
 */
export function createMockClient<T extends Tree>(
  api: T,
  options: MockClientOptions<T>,
): { client: Client; mock: MockApi };

export function createMockClient(
  api: Tree,
  {
    make,
    many,
    report,
    guards,
    ...options
  }: MockApiOptions & Omit<RuntimeClientOptions, "url" | "fetch" | "report">,
) {
  const mock = createMockApi(api, {
    make,
    ...(many === undefined ? {} : { many }),
    ...(report === undefined ? {} : { report }),
  });

  /** What a guard wants to hear, when nobody has said it. The key of `once` comes by itself. */
  const senders = Object.fromEntries(
    list(api).flatMap(([, { needs }]) =>
      needs.flatMap(({ name, sends }) => {
        if (sends === null || name === "once") {
          return [];
        }

        return [[name, { send: () => make(sends) }]];
      }),
    ),
  );

  const client = buildClient({
    wait: async () => {},
    ...options,
    url: "https://mock.accord",
    fetch: mock.fetch,
    guards: { ...senders, ...guards },
  });

  return { client, mock };
}
