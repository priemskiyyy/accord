import { createKey } from "src/client/createKey";
import { createPerson } from "src/client/createPerson";
import { createReporter } from "src/client/createReporter";
import { createStopped } from "src/client/createStopped";
import { judge } from "src/client/judge";
import { pause } from "src/client/pause";
import { reportToConsole } from "src/client/reportToConsole";
import { runInTime } from "src/client/runInTime";
import { sendOnce } from "src/client/sendOnce";
import { toHeader } from "src/client/toHeader";
import type { Heard } from "src/client/types/internal/Heard";
import type { RuntimeClientOptions } from "src/client/types/internal/RuntimeClientOptions";
import type { RuntimeSaid } from "src/client/types/internal/RuntimeSaid";
import type { Ref } from "src/client/types/Ref";
import { waitLonger } from "src/client/waitLonger";
import type { Operation } from "src/contract/types/Operation";
import { isSafeTwice } from "src/contract/utils/isSafeTwice";
import { readWith } from "src/contract/zod/readWith";
import { demandDuration } from "src/guards/demandDuration";

/** One, and three more. */
const TRIES = 4;

const isAct = (value: unknown): value is (said: RuntimeSaid) => unknown =>
  typeof value === "function";

/** Nothing has left, so nothing can have happened. */
const createNothing = (why: "offline" | "broken"): Heard => ({
  said: createStopped(why).said,
  ending: { kind: "refused" },
});

/** Who has asked, and until when they want to know. By the time of an answer, somebody else may use the app. */
type Asking = { asker: string | null; signal: AbortSignal | undefined };

/** The client as the code sees it. `createClient` gives it its types. */
export const buildClient = ({
  url,
  who: readWho = () => null,
  watchWho: watchSession = () => () => {},
  headers = () => ({}),
  guards = {},
  refused = {},
  cache = null,
  patience = "30s",
  createKey: nameWrite = createKey,
  report: tellApp = reportToConsole,
  fetch: send = (to, init) => fetch(to, init),
  wait = waitLonger,
}: RuntimeClientOptions) => {
  const root = url.replace(/\/+$/, "");
  const longest = demandDuration(patience, "patience");
  const report = createReporter(tellApp);
  const { who, watchWho } = createPerson(readWho, watchSession);

  const check = ({ operation }: Ref, input: unknown): RuntimeSaid => {
    const read = readWith(operation.input, input);

    if (!read.isRead) {
      return { status: "invalid", fields: read.fields };
    }

    return { status: "ok", value: read.value };
  };

  /** What the first guard says that would refuse. */
  const askGuards = ({ operation }: Ref) => {
    for (const { name, options } of operation.needs) {
      const said = guards[name]?.ask?.(options);

      if (said !== undefined) {
        return said;
      }
    }

    return undefined;
  };

  const refusal = (ref: Ref) => {
    try {
      const said = askGuards(ref);

      if (said === undefined || isAct(refused[said.status])) {
        // No screen has to think of what the app answers in one place.
        return undefined;
      }

      return said;
    } catch (error) {
      report(error, { operation: ref.path });

      return undefined;
    }
  };

  /** What every try carries. A write that is sent again has the same key. */
  const createInit = async ({ needs }: Operation, value: unknown) => {
    const sent: { [guard: string]: unknown } = {};

    for (const { name, sends } of needs) {
      if (name === "once") {
        sent[name] = { key: nameWrite() };
      } else if (sends !== null) {
        sent[name] = await guards[name]?.send?.();
      }
    }

    // It throws at what no header can hold. `fetch` would throw as well, and that looks like no network.
    const all = new Headers(await headers());

    all.set("content-type", "application/json");
    all.set("accord", toHeader(sent));

    return {
      method: "POST",
      headers: all,
      body: JSON.stringify(value),
      credentials: "include",
    } satisfies RequestInit;
  };

  const tryUntilHeard = async (
    { path, operation }: Ref,
    init: RequestInit,
    { asker, signal }: Asking,
  ): Promise<Heard> => {
    const tries = isSafeTwice(operation) ? TRIES : 1;
    let last = createNothing("offline");

    for (let turn = 0; turn < tries; turn += 1) {
      if (turn > 0) {
        await pause(() => wait(turn - 1), signal);
      }

      // Where the session is a cookie, the next try would go out as somebody else.
      if (signal?.aborted === true || who() !== asker) {
        return last;
      }

      const arrived = await sendOnce({
        send: (within) =>
          send(`${root}/${path.replaceAll(".", "/")}`, {
            ...init,
            signal: within,
          }),
        patience: longest,
        signal,
      });

      const { isPassing, ...heard } = judge(operation, arrived);

      if (!isPassing) {
        return heard;
      }

      last = heard;
    }

    return last;
  };

  const hear = async (
    ref: Ref,
    value: unknown,
    asking: Asking,
  ): Promise<Heard> => {
    try {
      const init = await runInTime(
        { long: longest, outer: asking.signal },
        async () => createInit(ref.operation, value),
      );

      if (init !== null) {
        return await tryUntilHeard(ref, init, asking);
      }

      if (asking.signal?.aborted === true) {
        return createNothing("offline");
      }

      throw new Error(
        `Accord: \`headers\` or \`send\` has brought nothing in ${patience}.`,
      );
    } catch (error) {
      report(error, { operation: ref.path });

      return createNothing("broken");
    }
  };

  const begin = (ref: Ref, input: unknown, asker: string | null) => {
    if (cache === null || ref.operation.kind === "query") {
      return () => {};
    }

    return cache.begin({ ref, who: asker, input });
  };

  const answer = (
    said: RuntimeSaid,
    path: string,
    asker: string | null,
  ): RuntimeSaid => {
    const act = refused[said.status];

    if (!isAct(act)) {
      return said;
    }

    const run = async () => act(said);

    if (who() === asker) {
      run().catch((error: unknown) => {
        report(error, { operation: path });
      });
    }

    return { status: "stopped", why: "answered", code: said.status };
  };

  const ask = async (
    ref: Ref,
    input: unknown,
    { signal }: { signal?: AbortSignal | undefined } = {},
  ) => {
    try {
      const checked = check(ref, input);

      if (checked.status !== "ok") {
        return checked;
      }

      const asker = who();
      const end = begin(ref, checked["value"], asker);

      const { said, ending } = await hear(ref, checked["value"], {
        asker,
        signal,
      });

      end(ending);

      return answer(said, ref.path, asker);
    } catch (error) {
      report(error, { operation: ref.path });

      return createStopped("broken").said;
    }
  };

  return {
    ask,
    check,
    refusal,
    heard: cache?.heard ?? (() => {}),
    who,
    watchWho,
  };
};
