import type { Operation } from "src/contract/types/Operation";
import { listFailures } from "src/contract/utils/listFailures";
import { cut } from "src/testing/attack/cut";
import { findLeaves } from "src/testing/attack/findLeaves";
import { replaceAt } from "src/testing/attack/replaceAt";
import type { Learned } from "src/testing/learn/Learned";
import type { Ask } from "src/testing/stress/types/Ask";
import type { Asker } from "src/testing/stress/types/Asker";
import type { Record } from "src/testing/stress/types/Record";
import type { Witness } from "src/testing/stress/types/Witness";

/** The failures that say that something is not there. */
const listMissing = (operation: Operation) =>
  listFailures(operation).flatMap(({ code, status }) => {
    if (status !== 404) {
      return [];
    }

    return [code];
  });

/** Asks for everything once more that somebody has seen, when all is quiet. What was answered is saved, so it has to be there. */
export const findLost = async (
  asker: Asker,
  {
    askings,
    sample,
    ask,
    record,
    witness,
  }: {
    askings: Learned[];
    sample: (path: string, me: unknown) => Promise<unknown>;
    ask: Ask;
    record: Record;
    witness: Witness;
  },
) => {
  /** Whether the server says that it knows nothing of what it has answered before. */
  const isLost = async (asking: Learned, own: string, id: unknown) => {
    const { path, operation } = asking;
    const input = replaceAt(await sample(path, asker.person), [own], id);
    const said = await ask(asking, asker, { input, key: "" });

    return said !== null && listMissing(operation).includes(said.status);
  };

  const look = async (asking: Learned) => {
    const { path, operation, knowledge } = asking;
    const { held, own } = knowledge;

    if (operation.kind !== "query" || held?.as !== "one" || own === null) {
      return;
    }

    // Something else may have gone together with what it belongs to.
    const all = witness
      .list(asker.who, held.kind)
      .filter(
        ({ from, fields }) =>
          ![...from, ...findLeaves(fields).map(({ value }) => value)].some(
            witness.isGone,
          ),
      );

    for (const { id } of all) {
      if (await isLost(asking, own, id)) {
        record.say(
          `${path}: ${cut(id)} was answered, and cannot be found any more. If another operation takes it away, name that one in \`forgets\``,
        );
      }
    }
  };

  for (const asking of askings) {
    await look(asking);
  }
};
