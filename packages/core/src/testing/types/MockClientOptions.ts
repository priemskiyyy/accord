import type { ClientGuards } from "src/client/types/ClientGuards";
import type { ClientOptions } from "src/client/types/ClientOptions";
import type { MockApiOptions } from "src/testing/types/MockApiOptions";

/** What `createMockClient()` is told: how to make values, and whatever `createClient` can be told. What a guard wants to hear may be left out, and is made up. */
export type MockClientOptions<T> = MockApiOptions &
  Without<ClientOptions<T>, "url" | "fetch" | "guards" | "report"> & {
    guards?: Partial<ClientGuards<T>>;
  };

/** `Omit` for each kind of options, so that a cache still demands to know who asks. */
type Without<One, Names extends string> = One extends unknown
  ? Omit<One, Names>
  : never;
