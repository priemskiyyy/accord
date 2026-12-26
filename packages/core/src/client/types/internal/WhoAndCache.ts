import type { ClientCache } from "src/client/types/ClientCache";

type Who = () => string | null;

/**
 * A cache has to know whose it is. Otherwise it would show one person what another one has left there.
 *
 * The stricter one stands first, because TypeScript explains a mistake by the last one: without a cache, nobody should read that `who` is missing.
 */
export type WhoAndCache =
  | {
      /** Who uses the app now. Without anybody it is `null`. It goes into the cache, so that nobody ever sees what somebody else has left there. */
      who: Who;
      /** Shows a write everywhere at once, and asks again what may have changed. */
      cache: ClientCache | null;
    }
  | {
      /** Who uses the app now. Without anybody it is `null`. */
      who?: Who;
      cache?: null;
    };
