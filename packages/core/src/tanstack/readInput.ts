import type { Client } from "src/client/types/Client";
import type { Ref } from "src/client/types/Ref";

/** The same question has one place in the cache, whether somebody wrote a default out or not. */
export const readInput = (client: Client, ref: Ref, input: unknown) => {
  const checked: { status: string; value?: unknown } = client.check(ref, input);

  if (checked.status !== "ok") {
    return input;
  }

  return checked.value;
};
