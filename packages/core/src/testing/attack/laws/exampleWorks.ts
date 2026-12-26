import { readWith } from "src/contract/zod/readWith";
import { cut } from "src/testing/attack/cut";
import { isSame } from "src/testing/attack/isSame";
import type { Law } from "src/testing/attack/types/Law";

/** The example is answered, and the answer is still the same after the client has read it. */
export const exampleWorks: Law = async ({ path, operation, open, say }) => {
  const { ada } = await open();
  const { body } = await ada.send(path, ada.inputs.get(path));

  if (body.status !== "ok") {
    say(`the example is answered with ${cut(body)}`);

    return;
  }

  const read = readWith(operation.output, body["value"]);

  if (!read.isRead) {
    say(
      `the client cannot read the answer ${cut(body["value"])}: ${cut(read.fields)}`,
    );

    return;
  }

  if (!isSame(read.value, body["value"])) {
    say(
      `the client makes ${cut(read.value)} of the answer ${cut(body["value"])}`,
    );
  }
};
