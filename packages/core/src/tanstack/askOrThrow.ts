import { createStopped } from "src/client/createStopped";
import type { Client } from "src/client/types/Client";
import type { RuntimeSaid } from "src/client/types/internal/RuntimeSaid";
import type { Ref } from "src/client/types/Ref";
import { isPassing } from "src/tanstack/isPassing";
import { Refusal } from "src/tanstack/Refusal";

type Asking = {
  who: string | null;
  input: unknown;
  signal: AbortSignal | undefined;
};

const askAs = async (
  client: Client,
  ref: Ref,
  { who, input, signal }: Asking,
) => {
  const nothing = createStopped("offline").said;

  if (client.who() !== who) {
    return nothing;
  }

  const said: RuntimeSaid = await client.ask(ref, input, { signal });

  if (client.who() !== who) {
    return nothing;
  }

  return said;
};

/**
 * TanStack Query knows data and errors, so everything but a good answer goes through it as an error.
 *
 * The place in the cache belongs to a person. When somebody else is signed in by now, their answer has no business there.
 */
export const askOrThrow = async (client: Client, ref: Ref, asking: Asking) => {
  const said = await askAs(client, ref, asking);

  if (said.status !== "ok") {
    throw new Refusal(said, {
      isPassing: isPassing(ref.operation, said.status),
    });
  }

  return said["value"];
};
