import type { ClientCache } from "src/client/types/ClientCache";
import type { ClientSettings } from "src/client/types/internal/ClientSettings";
import type { RuntimeSaid } from "src/client/types/internal/RuntimeSaid";

/** What `createClient()` is told, as the code sees it. */
export type RuntimeClientOptions = ClientSettings & {
  who?: () => string | null;
  cache?: ClientCache | null;
  guards?: {
    [name: string]:
      | {
          send?: () => unknown;
          ask?: (options: unknown) => RuntimeSaid | undefined;
        }
      | undefined;
  };
  refused?: { [code: string]: unknown };
};
