import type { Client } from "src/client/types/Client";
import type { Ref } from "src/client/types/Ref";
import type { Operation } from "src/contract/types/Operation";

/** Sends, and counts what is on its way. */
export const createSender = (client: Client, ref: Ref) => {
  const listeners = new Set<() => void>();
  let count = 0;
  let isWatched = false;

  const add = (step: number) => {
    count += step;

    for (const tell of listeners) {
      tell();
    }
  };

  return {
    send: async (input: unknown) => {
      add(1);

      try {
        return await client.ask<Operation>(ref, input);
      } finally {
        add(-1);
      }
    },
    /** Somebody shows whether one is on its way. Until then nothing is drawn again because of it, and the function stays the same. */
    watch: () => {
      isWatched = true;
    },
    isSending: () => isWatched && count > 0,
    subscribe: (tell: () => void) => {
      listeners.add(tell);

      return () => {
        listeners.delete(tell);
      };
    },
  };
};
