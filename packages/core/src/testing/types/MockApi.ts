import type { Ref } from "src/client/types/Ref";
import type { Operation } from "src/contract/types/Operation";
import type { Serve } from "src/server/types/Serve";
import type { MockOperation } from "src/testing/types/MockOperation";

/** A whole API without a server behind it. */
export type MockApi = {
  /** The mock as a server, for `hono`: a prototype runs against it, or an app on a phone. */
  serve: Serve;
  /** The mock as a network, for the option `fetch` of `createClient`. */
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  /** One operation, to say what it answers or to see what it was asked. */
  on: <O extends Operation>(ref: Ref<O>) => MockOperation<O>;
  /** Forgets everything that has happened, and everything that was said. */
  reset: () => void;
};
