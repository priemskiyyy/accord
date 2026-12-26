import { buildClient } from "src/client/buildClient";
import type { Client } from "src/client/types/Client";
import type { ClientOptions } from "src/client/types/ClientOptions";
import type { RuntimeClientOptions } from "src/client/types/internal/RuntimeClientOptions";
import type { Tree } from "src/contract/types/Tree";

/**
 * A client for a contract. It knows the type of it and not the contract itself, so an app loads only the operations that it uses.
 *
 * @example
 * ```ts
 * const client = createClient<Api>({
 *   url: "https://api.example.com/api",
 *   who: () => session.user?.id ?? null,
 *   guards: { version: { send: () => ({ app: "1.4.0" }) } },
 *   refused: { signedOut: () => router.replace("/sign-in") },
 *   cache: tanstack({ client: queryClient }),
 * });
 *
 * const said = await client.ask(foldersRename, { id, name });
 * ```
 */
export function createClient<T extends Tree>(options: ClientOptions<T>): Client;

export function createClient(options: RuntimeClientOptions) {
  return buildClient(options);
}
