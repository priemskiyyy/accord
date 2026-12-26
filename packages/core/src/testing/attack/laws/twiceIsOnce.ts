import { createOther } from "src/testing/attack/createOther";
import { cut } from "src/testing/attack/cut";
import { isSame } from "src/testing/attack/isSame";
import { nameNew } from "src/testing/attack/nameNew";
import type { Law } from "src/testing/attack/types/Law";
import type { Side } from "src/testing/attack/types/Side";

const HINT =
  'Give it `once`, or say `twice: "harmless"` when a second time changes nothing';

/** A bad network and a hurried finger send the same thing twice. */
export const twiceIsOnce: Law = async ({
  path,
  operation,
  open,
  say,
  skip,
}) => {
  const isOnce = operation.needs.some(({ name }) => name === "once");

  if (
    operation.kind === "query" ||
    (operation.twice === "harmless" && !isOnce)
  ) {
    return;
  }

  const see = async (ada: Side, before: Awaited<ReturnType<Side["see"]>>) =>
    nameNew(await ada.see(), before, ada.inputs.get(path));

  const { ada, bob } = await open();
  const input = ada.inputs.get(path);
  const before = await ada.see();
  const key = crypto.randomUUID();

  const both = await Promise.all([
    ada.send(path, input, key),
    ada.send(path, input, key),
  ]);

  const once = await see(ada, before);
  const third = await ada.send(path, input, key);
  const again = await see(ada, before);
  const { other, isPossible } = createOther(operation, input);

  const borrowed = await bob.send(path, bob.inputs.get(path), key);

  const reused =
    isOnce && other !== undefined ? await ada.send(path, other, key) : null;

  // A new world may be the same database, emptied. So from here on there is no way back to the first.
  const single = await open();
  const beforeSingle = await single.ada.see();

  const own = await single.ada.send(path, single.ada.inputs.get(path));
  const afterSingle = await see(single.ada, beforeSingle);

  if (once !== afterSingle) {
    say(`sent twice at the same moment, it happens twice. ${HINT}`);
  } else if (once !== again) {
    say(`sent again, it happens again. ${HINT}`);
  } else if (!isOnce) {
    skip(
      `says neither \`once\` nor \`twice\`, so the client never sends it again when an answer is lost. ${HINT}`,
    );
  }

  if (!isOnce) {
    return;
  }

  const alone = await single.bob.send(path, single.bob.inputs.get(path));

  const isTaken =
    borrowed.body.status === "keyReused" ||
    (isSame(borrowed, third) && !isSame(alone, own));

  if (alone.body.status === "ok" && isTaken) {
    say(
      "with the same key, somebody else hears what the first one has sent. `who` of `keep` has to say who asks",
    );
  }

  const first = both.find(({ body }) => body.status === "ok");

  if (!isSame(third.body, first?.body)) {
    say(
      `sent again, it answers something else: ${cut(third.body)}, and before ${cut(first?.body)}`,
    );
  }

  if (reused === null) {
    if (isPossible) {
      skip("no other input could be made up to send with the same key");
    }

    return;
  }

  if (reused.body.status !== "keyReused") {
    say(
      `the same key with another input is answered with ${reused.body.status}, and should be keyReused`,
    );
  }
};
