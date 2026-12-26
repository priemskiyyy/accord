import { readAnswer } from "src/client/readAnswer";
import { findThings } from "src/contract/utils/findThings";
import { withPatience } from "src/server/withPatience";
import { createSent } from "src/testing/attack/createSent";
import { cut } from "src/testing/attack/cut";
import { findLeaves } from "src/testing/attack/findLeaves";
import { travel } from "src/testing/attack/travel";
import type { Learned } from "src/testing/learn/Learned";
import type { Asker } from "src/testing/stress/types/Asker";
import type { Record } from "src/testing/stress/types/Record";
import type { Witness } from "src/testing/stress/types/Witness";
import type { World } from "src/testing/types/World";

/** Asks the server, and holds every answer against what the contract says and what was answered before. */
export const createAsk =
  ({
    world,
    sends,
    shared,
    patience,
    record,
    witness,
  }: {
    world: World<unknown>;
    sends: { [guard: string]: unknown };
    shared: string[];
    patience: number;
    record: Record;
    witness: Witness;
  }) =>
  async (
    { path, operation, knowledge: { held } }: Learned,
    { who, person, device }: Asker,
    { input, key }: { input: unknown; key: string },
  ) => {
    const start = performance.now();
    const asked = witness.look();

    const answer = await withPatience(
      world.serve(path, {
        headers: world.headersOf(person),
        body: travel(input),
        sent: createSent(operation.needs, sends, key),
      }),
      patience,
    );

    if (answer === null) {
      record.say(`${path}: no answer came within ${patience / 1_000} seconds`);

      return null;
    }

    const { body } = travel(answer);
    const { said } = readAnswer(operation, body);

    record.write(path, body.status, performance.now() - start);

    if (body.status === "broken") {
      record.say(`${path}: it broke: ${cut(body)}`);
    } else if (said.status === "stopped") {
      record.say(
        `${path}: it says something that the contract does not have: ${cut(body)}`,
      );
    } else if (said.status === "invalid") {
      record.say(
        `${path}: it refuses an input that the contract allows: ${cut(body)}`,
      );
    }

    if (said.status !== "ok" || held === null || held.as === "gone") {
      return said;
    }

    const holds = { thing: held.kind, as: held.as, id: held.id };

    for (const { id, fields } of findThings({ holds }, said["value"])) {
      witness.see(
        {
          kind: held.kind,
          id,
          fields,
          path,
          from: findLeaves(input).map(({ value }) => value),
        },
        {
          who,
          device,
          asked,
          version: held.version,
          isShared: shared.includes(path),
        },
      );
    }

    return said;
  };
