import type { Answer } from "src/contract/types/Answer";
import type { Asked } from "src/contract/types/Asked";
import type { Fields } from "src/contract/types/Fields";
import { createInvalid } from "src/server/createInvalid";
import { readOutside } from "src/server/readOutside";
import { sealAnswer } from "src/server/sealAnswer";
import { sealFailure } from "src/server/sealFailure";
import { sealWork } from "src/server/sealWork";
import type { Prepared } from "src/server/types/internal/Prepared";
import type { RuntimeGives } from "src/server/types/internal/RuntimeGives";
import type { Sealed } from "src/server/types/internal/Sealed";

const nameAfter = (guard: string, fields: Fields): Fields =>
  Object.fromEntries(
    Object.entries(fields).map(([name, code]) => [`${guard}.${name}`, code]),
  );

/** Goes through the guards from the outside to the inside, and then to the work. The input is read when somebody needs it, so a stranger learns nothing from it. */
export const answerOne = async <Place>(
  { path, operation, steps, handler }: Prepared<Place>,
  { headers, body, sent, signal }: Asked,
  {
    leave,
    saved,
  }: {
    leave: (sealed: Sealed) => Answer;
    /** The work has answered well, and everything that was begun is over. A guard may have said something else long before. */
    saved: (given: RuntimeGives) => Promise<void>;
  },
  start: Place,
) => {
  // Whatever `next` made. A guard can answer with nothing else.
  const made = new WeakSet();
  let given: RuntimeGives = {};
  let read: ReturnType<typeof readOutside> | null = null;
  let running = 0;
  let isGood = false;

  const isMade = (said: unknown): said is Answer =>
    typeof said === "object" && said !== null && made.has(said);

  const finish = (answer: Answer) => {
    made.add(answer);

    return answer;
  };

  const readInput = () => {
    read = read ?? readOutside(operation.input, body);

    return read;
  };

  const work = async (gives: RuntimeGives, place: Place) => {
    const input = readInput();

    if (!input.isRead) {
      return finish(createInvalid(input.fields));
    }

    const said = await handler(input.value, gives, place);

    return finish(leave(sealWork(path, operation, said)));
  };

  const go = async (
    at: number,
    gives: RuntimeGives,
    place: Place,
  ): Promise<Answer> => {
    const step = steps[at];

    given = gives;

    if (step === undefined) {
      return work(gives, place);
    }

    const { guard, half } = step;
    const input = guard.reads === null ? null : readInput();

    if (input?.isRead === false) {
      return finish(createInvalid(input.fields));
    }

    // The operation may ask less of a field than the guard does.
    const part =
      guard.reads === null ? null : readOutside(guard.reads, input?.value);

    if (part?.isRead === false) {
      return finish(createInvalid(part.fields));
    }

    const added =
      guard.sends === null
        ? null
        : readOutside(
            guard.sends,
            Object.hasOwn(sent, guard.name) ? sent[guard.name] : undefined,
          );

    if (added?.isRead === false) {
      return finish(createInvalid(nameAfter(guard.name, added.fields)));
    }

    let isCalled = false;

    const anew = (more: RuntimeGives, inside: Place) =>
      begin(at + 1, { ...gives, ...more }, inside);

    const next = async (more: RuntimeGives, inside: Place) => {
      if (isCalled) {
        throw new Error(
          `Accord: the guard "${guard.name}" of "${path}" called next twice, and the work would have been done twice.`,
        );
      }

      isCalled = true;

      return anew(more, inside);
    };

    const replay = (kept: unknown) =>
      finish(leave(sealAnswer(operation, kept)));

    const said = await half(
      {
        ...gives,
        options: guard.options,
        headers,
        sent: added?.value,
        input: part?.value,
        operation: path,
        body,
        signal,
      },
      Object.assign(next, { anew, replay }),
      place,
    );

    if (isMade(said)) {
      return said;
    }

    return finish(
      leave(
        sealFailure(guard.fails, said) ?? {
          isSealed: false,
          error: new Error(
            `Accord: the guard "${guard.name}" of "${path}" answered something that is no refusal of its own, and that next did not make.`,
          ),
        },
      ),
    );
  };

  /** Goes on, and knows when the last of it is over. A guard may answer long before the work behind it does. */
  const begin = async (at: number, gives: RuntimeGives, place: Place) => {
    running += 1;

    try {
      const answer = await go(at, gives, place);

      isGood = isGood || answer.http === 200;

      return answer;
    } catch (error) {
      // Whatever was good before, it was not saved.
      isGood = false;

      throw error;
    } finally {
      running -= 1;

      if (running === 0 && isGood) {
        await saved(given);
      }
    }
  };

  return begin(0, {}, start);
};
