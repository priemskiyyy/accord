import { isSafeTwice } from "src/contract/utils/isSafeTwice";
import { cut } from "src/testing/attack/cut";
import { isSame } from "src/testing/attack/isSame";
import { replaceAt } from "src/testing/attack/replaceAt";
import type { Learned } from "src/testing/learn/Learned";
import { toFields } from "src/testing/mock/toFields";
import type { Ask } from "src/testing/stress/types/Ask";
import type { Asker } from "src/testing/stress/types/Asker";
import type { Record } from "src/testing/stress/types/Record";
import type { Witness } from "src/testing/stress/types/Witness";
import { vary } from "src/testing/stress/vary";
import type { Chance } from "src/testing/types/internal/Chance";

/** As often as the client tries. */
const TRIES = 4;

/** How often a hurried finger sends the same thing twice at the same moment. */
const HURRY = 0.2;

/** How often somebody tries what belongs to the other one. */
const NOSY = 0.1;

/** One device, that asks one thing after the other as somebody does who is in a hurry, over a bad network. */
export const runDevice = async (
  asker: Asker,
  {
    askings,
    sample,
    ask,
    shared,
    isOver,
    loss,
    chance,
    record,
    witness,
  }: {
    askings: Learned[];
    sample: (path: string, me: unknown) => Promise<unknown>;
    ask: Ask;
    shared: string[];
    /** Whether this turn is one too many. */
    isOver: (turn: number) => boolean;
    loss: number;
    chance: Chance;
    record: Record;
    witness: Witness;
  },
) => {
  const choose = () => {
    const one = askings[chance.below(askings.length)];

    // Whoever deletes as often as they read is soon alone with nothing.
    if (one?.knowledge.held?.as === "gone" && chance.is(0.7)) {
      return askings[chance.below(askings.length)];
    }

    return one;
  };

  const listPlaces = ({ knowledge: { held, own, links } }: Learned) => {
    if (held === null || own === null) {
      return links;
    }

    return [...links, { field: own, kind: held.kind }];
  };

  /** The example, or the same with something that was seen here before in the place of its ids. */
  const createInput = async (asking: Learned) => {
    const { path, operation } = asking;
    const places = listPlaces(asking);
    let input = await sample(path, asker.person);

    for (const { field, kind } of places) {
      const seen = witness.list(asker.who, kind);
      const one = seen[chance.below(seen.length)];

      if (one !== undefined && chance.is(0.5)) {
        input = replaceAt(input, [field], one.id);
      }
    }

    if (operation.kind === "query" || chance.is(0.3)) {
      return input;
    }

    return vary(operation, input, {
      chance,
      names: places.map(({ field }) => field),
    });
  };

  const send = async (asking: Learned, input: unknown) => {
    const question = { input, key: crypto.randomUUID() };
    const isSafe = isSafeTwice(asking.operation);
    const answers: unknown[] = [];

    for (let turn = 0; turn < (isSafe ? TRIES : 1); turn += 1) {
      if (chance.is(loss)) {
        // It never arrived, so there is nothing to hear.
        continue;
      }

      const times = isSafe && chance.is(HURRY) ? [0, 1] : [0];

      const heard = await Promise.all(
        times.map(() => ask(asking, asker, question)),
      );

      answers.push(...heard.filter((said) => said?.status === "ok"));

      if (!chance.is(loss)) {
        // Otherwise nobody has heard the answer, and it is sent again.
        break;
      }
    }

    const [first, ...others] = answers;
    const other = others.find((one) => !isSame(one, first));

    if (
      other !== undefined &&
      asking.operation.needs.some(({ name }) => name === "once")
    ) {
      record.say(
        `${asking.path}: the same key was answered in two ways: ${cut(first)}, and ${cut(other)}`,
      );
    }

    return answers.length > 0;
  };

  /** Puts one id of the other person into an input that is good. Whoever checks only the other ids lets it through. */
  const pry = async (asking: Learned) => {
    const places = listPlaces(asking);
    const place = places[chance.below(places.length)];

    if (place === undefined || shared.includes(asking.path)) {
      return;
    }

    const strange = witness.listStrange(asker.who, place.kind);
    const one = strange[chance.below(strange.length)];

    if (one === undefined) {
      return;
    }

    const input = replaceAt(await createInput(asking), [place.field], one.id);

    if (await send(asking, input)) {
      record.say(
        `${asking.path}: somebody gets in with the \`${place.field}\` of somebody else`,
      );
    }
  };

  for (let turn = 0; !isOver(turn); turn += 1) {
    const asking = choose();

    if (asking === undefined) {
      return;
    }

    if (chance.is(NOSY)) {
      await pry(asking);
    }

    const { held, own } = asking.knowledge;
    const input = await createInput(asking);

    if (held?.as === "gone" && own !== null) {
      witness.drop(toFields(input)[own]);
    }

    await send(asking, input);
  }
};
