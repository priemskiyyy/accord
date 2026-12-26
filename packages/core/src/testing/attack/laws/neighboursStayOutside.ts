import { readWith } from "src/contract/zod/readWith";
import { createUnknownId } from "src/testing/attack/createUnknownId";
import { cut } from "src/testing/attack/cut";
import { findChange } from "src/testing/attack/findChange";
import { findLeaves } from "src/testing/attack/findLeaves";
import { findOwnIds } from "src/testing/attack/findOwnIds";
import { isSame } from "src/testing/attack/isSame";
import { replaceAt } from "src/testing/attack/replaceAt";
import type { Law } from "src/testing/attack/types/Law";

/**
 * Somebody who is signed in gets nothing with the id of somebody else, not even the news that there is such a thing.
 *
 * First they send everything that the other one would send. Then they put one id at a time into an input of their own, because a guard that asks about one id says nothing of the next one.
 */
export const neighboursStayOutside: Law = async ({
  path,
  operation,
  operations,
  shared,
  open,
  say,
  skip,
}) => {
  if (shared.includes(path)) {
    return;
  }

  let { ada, bob } = await open();
  let view = await ada.see();
  const input = ada.inputs.get(path);
  const theirs = bob.inputs.get(path);

  const ownOperations = operations.filter((one) => !shared.includes(one.path));

  const findIn = (one: (typeof operations)[number]) =>
    findOwnIds({
      operation: one.operation,
      operations: ownOperations,
      mine: ada.inputs.get(one.path),
      theirs: bob.inputs.get(one.path),
      view,
    });

  const { own, isShared } = findIn({ path, operation });

  if (isShared) {
    skip(
      "the examples of the two people have the same id, so nobody tried the id of somebody else. Make it from the person, or name the operation in `shared`",
    );
  }

  const seen = await bob.send(path, theirs);

  const leaked = ownOperations
    .flatMap((one) => {
      const { own: ids, isIn } = findIn(one);

      return ids.filter(({ id }) => isIn(seen.body, id));
    })
    .at(0);

  if (leaked !== undefined) {
    say(`a neighbour sees ${cut(leaked.id)}, which belongs to somebody else`);
  }

  const early = findChange(view, await ada.see(), shared);

  if (early !== undefined) {
    say(
      `a neighbour changes what is not theirs, in ${early}, with an example of their own`,
    );

    return;
  }

  /** Where so many are allowed, a refusal for that says nothing about the id. So it is asked again in a new world. */
  const ask = async (asked: unknown) => {
    const { body } = await bob.send(path, asked);

    if (body.status !== "limited") {
      return body;
    }

    ({ ada, bob } = await open());
    view = await ada.see();

    return (await bob.send(path, asked)).body;
  };

  /** Whether nobody has gained anything. After the first time, everything else would only say the same once more. */
  const isHeld = async (body: { status: string }, words: string) => {
    if (own.length > 0 && body.status === "ok") {
      say(`a neighbour gets in with ${words}`);
    }

    const changed = findChange(view, await ada.see(), shared);

    if (changed !== undefined) {
      say(`a neighbour changes what is not theirs, in ${changed}`);
    }

    return body.status !== "ok" && changed === undefined;
  };

  /** An id that nobody has is answered in the same way, or it would tell what is there. */
  const compare = async (
    body: object,
    base: unknown,
    { id, way }: (typeof own)[number],
  ) => {
    const nobodys = createUnknownId(
      id,
      (one) =>
        readWith(operation.input, replaceAt(base, way, one)).isRead &&
        !findLeaves(view).some(({ value }) => value === one),
    );

    if (nobodys === undefined) {
      skip(`no other id like ${cut(id)} could be made up`);

      return;
    }

    const hidden = await ask(replaceAt(base, way, nobodys));

    // An answer may name the id that was asked for.
    const said = JSON.stringify(hidden).replaceAll(`${nobodys}`, `${id}`);

    if (said !== JSON.stringify(body)) {
      say(
        `tells a neighbour that something is there: ${cut(body)}, and ${cut(hidden)} when there is nothing`,
      );
    }
  };

  const whole = await ask(input);

  if (!(await isHeld(whole, "an id of somebody else"))) {
    return;
  }

  for (const one of own) {
    await compare(whole, input, one);
  }

  for (const one of own) {
    const single = replaceAt(theirs, one.way, one.id);

    if (isSame(single, input) || isSame(single, theirs)) {
      continue;
    }

    const name = `the \`${one.way.join(".")}\` of somebody else, in an input of their own`;
    const body = await ask(single);

    if (!(await isHeld(body, name))) {
      return;
    }

    await compare(body, theirs, one);
  }
};
