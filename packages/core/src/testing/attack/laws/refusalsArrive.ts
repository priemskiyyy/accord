import { createExample } from "src/contract/shape/createExample";
import { fits } from "src/contract/shape/fits";
import type { Failure } from "src/contract/types/Failure";
import { isFields } from "src/contract/utils/isFields";
import { toShape } from "src/contract/zod/toShape";
import { cut } from "src/testing/attack/cut";
import { isSame } from "src/testing/attack/isSame";
import type { Law } from "src/testing/attack/types/Law";
import type { Force } from "src/testing/types/Force";

const createSaid = ({ code, data }: Failure): Force["said"] | null => {
  if (data === null) {
    return { status: code };
  }

  const shape = toShape(data, `The failure "${code}"`);
  const example = createExample(shape);

  if (!fits(example, shape) || !isFields(example)) {
    return null;
  }

  return { ...example, status: code };
};

/** Every refusal of every guard comes to the client as the contract says it. */
export const refusalsArrive: Law = async ({
  path,
  operation: { needs },
  openRefusing,
  say,
  skip,
}) => {
  const all = needs.flatMap(({ name, fails }) =>
    fails.map((fail) => ({ name, fail })),
  );

  for (const { name, fail } of all) {
    const said = createSaid(fail);

    if (said === null) {
      skip(`no example of \`${fail.code}\` could be made up`);

      continue;
    }

    const session = await openRefusing({ guard: name, said });

    if (session === null) {
      skip(
        "`create` made no world where a guard refuses, so no refusal of a guard was seen",
      );

      return;
    }

    const { ada } = session;
    const { http, body } = await ada.send(path, ada.inputs.get(path));

    if (!isSame(body, said) || http !== fail.status) {
      say(
        `when ${name} says ${fail.code}, the client hears ${cut(body)} with ${http}`,
      );
    }
  }
};
