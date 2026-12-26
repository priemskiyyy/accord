import type { RuntimeSaid } from "src/client/types/internal/RuntimeSaid";
import type { Ref } from "src/client/types/Ref";
import type { Asked } from "src/contract/types/Asked";
import type { Failure } from "src/contract/types/Failure";
import type { Guard } from "src/contract/types/Guard";
import type { Operation } from "src/contract/types/Operation";
import type { Tree } from "src/contract/types/Tree";
import { isOperation } from "src/contract/utils/isOperation";
import { listFailures } from "src/contract/utils/listFailures";
import { readWith } from "src/contract/zod/readWith";
import { createServer } from "src/server/createServer";
import { reportToConsole } from "src/server/reportToConsole";
import type { RuntimeHalf } from "src/server/types/internal/RuntimeHalf";
import type { RuntimeHandler } from "src/server/types/internal/RuntimeHandler";
import type { RuntimeWork } from "src/server/types/internal/RuntimeWork";
import { learn } from "src/testing/learn/learn";
import { createFetch } from "src/testing/mock/createFetch";
import { createGates } from "src/testing/mock/createGates";
import { createOnce } from "src/testing/mock/createOnce";
import { createThings } from "src/testing/mock/createThings";
import { readSaid } from "src/testing/mock/readSaid";
import { toFields } from "src/testing/mock/toFields";
import type { MockPlace } from "src/testing/mock/types/MockPlace";
import type { MockApi } from "src/testing/types/MockApi";
import type { MockApiOptions } from "src/testing/types/MockApiOptions";

type Decide = (input: unknown) => RuntimeSaid | null;

/** How a server says that it has nothing of use. */
const STOPPED = {
  offline: { http: 503, body: { status: "broken", code: "offline" } },
  broken: { http: 500, body: { status: "broken", code: "mock" } },
  unknown: { http: 409, body: { status: "fromTomorrow" } },
};

const isWhy = (why: unknown): why is keyof typeof STOPPED =>
  typeof why === "string" && Object.hasOwn(STOPPED, why);

/**
 * A whole API without a server behind it. It goes through the guards as the real one does, and nothing leaves it that the contract does not have.
 *
 * What was made is in the lists, what was changed is changed everywhere, and what is gone is gone. It knows that from `holds`, and from the schemas that operations share.
 *
 * @example
 * ```ts
 * const mock = createMockApi(api, { make: faux.scene().make });
 *
 * mock.on(folders.get).answer({ status: "folderNotFound" });
 * ```
 */
export function createMockApi(api: Tree, options: MockApiOptions): MockApi;

export function createMockApi(
  api: Tree,
  { make, many = 3, report = reportToConsole }: MockApiOptions,
) {
  const operations = learn(api);
  const things = createThings(make, many);
  const gates = createGates();
  const answers = new Map<string, { decide: Decide; times: number }>();
  let asked: { path: string; input: unknown }[] = [];
  const once = createOnce();

  const find = (path: string) => {
    const known = operations.find((one) => one.path === path);

    if (known === undefined) {
      throw new Error(`Accord: there is no "${path}" in this contract.`);
    }

    return known;
  };

  const work: RuntimeHandler<MockPlace> = async (input, _, { path, said }) => {
    if (said?.status === "ok") {
      return said["value"];
    }

    if (said !== null) {
      return said;
    }

    return things.answer(find(path), toFields(input));
  };

  const toWork = (tree: Tree): RuntimeWork<RuntimeHandler<MockPlace>> =>
    Object.fromEntries(
      Object.entries(tree).map(([name, one]) => [
        name,
        isOperation(one) ? work : toWork(one),
      ]),
    );

  /** Every guard lets everybody in, until it is told to refuse. */
  const toHalf =
    ({ name, fails }: Guard): RuntimeHalf<MockPlace> =>
    async (told, next, place) => {
      const { said } = place;

      if (said !== null && fails.some(({ code }) => code === said.status)) {
        return said;
      }

      if (name === "once") {
        return once.run(told, next, place);
      }

      return next({}, place);
    };

  const server = createServer<MockPlace>(api, {
    guards: Object.fromEntries(
      operations.flatMap(({ operation }) =>
        operation.needs.map((guard) => [guard.name, toHalf(guard)]),
      ),
    ),
    work: toWork(api),
    report,
    changed: () => {},
  });

  const makeFailure = ({ code, data }: Failure): RuntimeSaid => ({
    ...(data === null ? {} : toFields(make(data))),
    status: code,
  });

  const every = (operation: Operation) => {
    const failures = listFailures(operation).map(
      (failure): [string, RuntimeSaid] => [failure.code, makeFailure(failure)],
    );

    return Object.fromEntries([
      ["ok", { status: "ok", value: make(operation.output) }],
      ...failures,
      ["stopped", { status: "stopped", why: "offline" }],
    ]);
  };

  /** Somebody asks for a thing that is gone, and the operation has a word for that. */
  const findLost = (path: string, input: unknown) => {
    const { operation, knowledge } = find(path);
    const { held, own, links } = knowledge;
    const fields = toFields(input);

    const isLost =
      links.some(({ field, kind }) => things.isGone(kind, fields[field])) ||
      (held !== null && own !== null && things.isGone(held.kind, fields[own]));

    const failure = listFailures(operation).find(
      ({ status }) => status === 404,
    );

    if (!isLost || failure === undefined) {
      return null;
    }

    return makeFailure(failure);
  };

  /** What it says now, and `null` when that is as usual. */
  const decide = (path: string, input: unknown) => {
    const { operation } = find(path);
    const answer = answers.get(path);
    const said = answer?.decide(input) ?? null;

    if (answer === undefined || said === null) {
      return findLost(path, input);
    }

    answer.times -= 1;

    if (answer.times <= 0) {
      answers.delete(path);
    }

    return readSaid(path, operation, said);
  };

  const serve = async (path: string, one: Asked) => {
    if (!operations.some((one) => one.path === path)) {
      return server(path, one, { path, said: null });
    }

    const input = readWith(find(path).operation.input, one.body);

    if (!input.isRead) {
      await gates.pass(path);

      return server(path, one, { path, said: null });
    }

    asked = [...asked, { path, input: input.value }];
    await gates.pass(path);

    // Whoever had to wait hears what is true at the end of it.
    const said = decide(path, input.value);

    if (said?.status === "stopped" && isWhy(said["why"])) {
      return STOPPED[said["why"]];
    }

    return server(path, one, { path, said });
  };

  return {
    serve,
    fetch: createFetch(
      operations.map(({ path }) => path),
      async (path, one) => {
        const answer = await serve(path, one);

        if (answer === STOPPED.offline) {
          throw new TypeError("The network is gone.");
        }

        return answer;
      },
    ),
    on: ({ path }: Ref) => {
      const { operation, knowledge } = find(path);

      return {
        answer: (
          said: RuntimeSaid | Decide | null,
          { times = Number.POSITIVE_INFINITY }: { times?: number } = {},
        ) => {
          if (said === null) {
            answers.delete(path);
          } else if (typeof said === "function") {
            answers.set(path, { decide: said, times });
          } else {
            readSaid(path, operation, said);
            answers.set(path, { decide: () => said, times });
          }
        },
        put: (thing: unknown) => {
          if (knowledge.held?.as !== "one") {
            throw new Error(
              `Accord: the answer of "${path}" is not one thing.`,
            );
          }

          readSaid(path, operation, { status: "ok", value: thing });
          things.put(knowledge.held, toFields(thing));
        },
        hold: () => gates.hold(path),
        asked: () =>
          asked.flatMap((one) => {
            if (one.path !== path) {
              return [];
            }

            return [one.input];
          }),
        every: () => every(operation),
      };
    },
    reset: () => {
      things.reset();
      gates.reset();
      answers.clear();
      asked = [];
      once.reset();
    },
  };
}
