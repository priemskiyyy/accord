import { readBody } from "src/client/readBody";
import { runInTime } from "src/client/runInTime";
import type { Arrived } from "src/client/types/internal/Arrived";

const SILENCE = { kind: "silence" } satisfies Arrived;

/** One try. A break in the middle of an answer is silence as well: nobody knows what it would have been. */
export const sendOnce = async ({
  send,
  patience,
  signal,
}: {
  send: (signal: AbortSignal) => Promise<Response>;
  patience: number;
  signal: AbortSignal | undefined;
}): Promise<Arrived> => {
  try {
    const arrived = await runInTime(
      { long: patience, outer: signal },
      async (within): Promise<Arrived> => {
        const response = await send(within);
        const body = readBody(await response.text());

        return { kind: "answer", http: response.status, body };
      },
    );

    return arrived ?? SILENCE;
  } catch {
    return SILENCE;
  }
};
