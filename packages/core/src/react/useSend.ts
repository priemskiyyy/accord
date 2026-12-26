import { useMemo, useSyncExternalStore } from "react";
import type { Ref } from "src/client/types/Ref";
import type { AnyRequest } from "src/contract/types/AnyRequest";
import { createSender } from "src/react/createSender";
import type { Send } from "src/react/types/Send";
import { useClient } from "src/react/useClient";

/**
 * What the hook of a request does. It gives the same function until something changes that the screen shows: why it would be refused, or whether one is on its way.
 *
 * @example
 * ```tsx
 * const rename = useSend(foldersRename);
 *
 * const said = await rename({ id, name });
 * ```
 */
export function useSend<O extends AnyRequest>(ref: Ref<O>): Send<O>;

export function useSend(ref: Ref) {
  const client = useClient();
  const sender = useMemo(() => createSender(client, ref), [client, ref]);

  const isSending = useSyncExternalStore(
    sender.subscribe,
    sender.isSending,
    sender.isSending,
  );

  // The app makes a new one each time, and it is the same one as long as it says the same.
  const told = JSON.stringify(client.refusal(ref) ?? null);

  return useMemo(() => {
    const refusal: unknown = JSON.parse(told);

    const send = Object.assign(async (input: unknown) => sender.send(input), {
      refusal: refusal ?? undefined,
      check: (input: unknown) => client.check(ref, input),
    });

    return Object.defineProperty(send, "isSending", {
      get: () => {
        sender.watch();

        return isSending;
      },
    });
  }, [client, ref, sender, told, isSending]);
}
