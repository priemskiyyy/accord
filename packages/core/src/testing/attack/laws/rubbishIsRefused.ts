import { findFields } from "src/contract/zod/findFields";
import { readWith } from "src/contract/zod/readWith";
import { createBadInputs } from "src/testing/attack/createBadInputs";
import { cut } from "src/testing/attack/cut";
import { isSame } from "src/testing/attack/isSame";
import { travel } from "src/testing/attack/travel";
import type { Law } from "src/testing/attack/types/Law";

/** Whatever is sent, nothing breaks. And what is refused has changed nothing. */
export const rubbishIsRefused: Law = async ({
  path,
  operation,
  open,
  say,
  skip,
}) => {
  let { ada } = await open();
  let before = await ada.see();

  const inputs = createBadInputs(
    ada.inputs.get(path),
    findFields(operation.input).map(({ name }) => name),
  ).map(travel);

  const isGood = (input: unknown) => readWith(operation.input, input).isRead;

  // These never come to the work, and one look at the end is enough for all of them.
  for (const input of inputs.filter((one) => !isGood(one))) {
    const { body } = await ada.send(path, input);

    if (body.status === "ok" || body.status === "broken") {
      say(`answers ${cut(input)} with ${body.status}`);

      return;
    }
  }

  if (!isSame(await ada.see(), before)) {
    say("refuses an input as invalid, and has changed something");

    return;
  }

  for (const input of inputs.filter(isGood)) {
    let { body } = await ada.send(path, input);

    if (body.status === "limited") {
      ({ ada } = await open());
      before = await ada.see();
      ({ body } = await ada.send(path, input));
    }

    if (body.status === "limited") {
      skip("the limit is too low to try more than one input");

      return;
    }

    if (body.status === "broken") {
      say(`breaks with ${cut(input)}`);

      return;
    }

    const after = await ada.see();

    if (body.status === "ok" && operation.kind === "request") {
      before = after;

      continue;
    }

    if (!isSame(after, before)) {
      say(
        `answers ${cut(input)} with ${body.status}, and has changed something`,
      );

      return;
    }
  }
};
