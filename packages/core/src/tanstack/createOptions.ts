import type { Client } from "src/client/types/Client";
import type { Ref } from "src/client/types/Ref";
import type { AnyQuery } from "src/contract/types/AnyQuery";
import type { AskOf } from "src/contract/types/AskOf";
import { askOrThrow } from "src/tanstack/askOrThrow";
import { createShared } from "src/tanstack/createShared";
import { readInput } from "src/tanstack/readInput";
import type { QueryOptions } from "src/tanstack/types/QueryOptions";

/**
 * The options of a query, for everything that TanStack Query can do beside the hooks.
 *
 * @example
 * ```ts
 * await queryClient.query(createOptions(client, foldersGet, { id }));
 * ```
 */
export function createOptions<O extends AnyQuery>(
  client: Client,
  ref: Ref<O>,
  input: AskOf<O>,
): QueryOptions<O>;

export function createOptions(client: Client, ref: Ref, input: unknown) {
  const who = client.who();

  return {
    ...createShared(ref, who, "one", readInput(client, ref, input)),
    queryFn: async ({ signal }: { signal?: AbortSignal }) =>
      askOrThrow(client, ref, { who, input, signal }),
  };
}
