import type { Operation } from "src/contract/types/Operation";
import { nameGuard } from "src/contract/utils/nameGuard";
import { createSent } from "src/testing/attack/createSent";
import { travel } from "src/testing/attack/travel";
import type { Session } from "src/testing/attack/types/Session";
import type { Side } from "src/testing/attack/types/Side";
import { createFirst } from "src/testing/createFirst";
import type { Force } from "src/testing/types/Force";
import type { RuntimeCreate } from "src/testing/types/internal/RuntimeCreate";
import type { World } from "src/testing/types/World";

/** Opens a new world, and lets two people and a stranger ask it. The one before is closed first, as both may be the same database. */
export const createOpen = ({
  operations,
  sample,
  create,
  sends,
  hide,
  count,
}: {
  operations: { path: string; operation: Operation }[];
  sample: (path: string, me: unknown) => Promise<unknown>;
  create: RuntimeCreate;
  sends: { [guard: string]: unknown };
  /** Takes out of an answer what is another one each time. */
  hide: (path: string, value: unknown) => unknown;
  count: () => void;
}) => {
  let last: World<unknown> | null = null;

  const queries = operations.filter(
    ({ operation }) => operation.kind === "query",
  );

  const guards = new Set(
    operations.flatMap(({ operation }) =>
      operation.needs.flatMap((guard) => [guard.name, nameGuard(guard)]),
    ),
  );

  const findGuards = (path: string) =>
    operations.flatMap(({ path: own, operation }) => {
      if (own !== path) {
        return [];
      }

      return operation.needs;
    });

  const close = async () => {
    const world = last;

    last = null;
    await world?.close?.();
  };

  const enter = async (world: World<unknown>): Promise<Session> => {
    last = world;

    const createSend =
      (person: unknown): Side["send"] =>
      async (path, input, key = crypto.randomUUID()) => {
        count();

        return travel(
          await world.serve(path, {
            headers: world.headersOf(person),
            body: travel(input),
            sent: createSent(findGuards(path), sends, key),
          }),
        );
      };

    const createSide = async (person: unknown): Promise<Side> => {
      const send = createSend(person);

      const inputs = new Map(
        await Promise.all(
          operations.map(async ({ path }): Promise<[string, unknown]> => [
            path,
            await sample(path, person),
          ]),
        ),
      );

      return {
        inputs,
        send,
        see: async () =>
          Object.fromEntries(
            await Promise.all(
              queries.map(async ({ path }): Promise<[string, unknown]> => {
                const { body } = await send(path, inputs.get(path));

                return [path, hide(path, body["value"] ?? body)];
              }),
            ),
          ),
      };
    };

    const { refused = {} } = world;

    const lost = Object.keys(refused).find((name) => !guards.has(name));

    if (lost !== undefined) {
      throw new Error(
        `Accord: \`refused\` names \`${lost}\`, and no operation needs it.`,
      );
    }

    return {
      refused: Object.fromEntries(
        await Promise.all(
          Object.entries(refused).map(
            async ([name, person]): Promise<[string, Side]> => [
              name,
              await createSide(person),
            ],
          ),
        ),
      ),
      ada: await createSide(world.ada),
      bob: await createSide(world.bob),
      stranger: { send: createSend(null) },
    };
  };

  return {
    open: async () => {
      await close();

      return enter(await createFirst(create));
    },
    /** The same where one guard refuses, or `null` when nobody can tell it to. */
    openRefusing: async (force: Force) => {
      await close();

      const world = await create(force);

      if (world === null) {
        return null;
      }

      return enter(world);
    },
    close,
  };
};
