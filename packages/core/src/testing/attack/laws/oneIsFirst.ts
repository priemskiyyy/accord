import type { Law } from "src/testing/attack/types/Law";
import type { Session } from "src/testing/attack/types/Session";

/** As often as two are sent at the same moment. A server that looks first and takes later may be quick enough once. */
const TURNS = 3;

/**
 * When two want the same thing, one of them is first. So whoever is refused after another one is refused beside it as well.
 *
 * Between a look at what is free and the moment when it is taken, there is room for somebody else.
 */
export const oneIsFirst: Law = async ({ path, operation, open, say }) => {
  if (operation.kind === "query") {
    return;
  }

  // The same person may do this twice, and both times are right.
  const isHarmless =
    operation.twice === "harmless" || operation.holds?.as === "gone";

  const people = isHarmless
    ? [({ bob }: Session) => bob]
    : [({ ada }: Session) => ada, ({ bob }: Session) => bob];

  for (const choose of people) {
    const session = await open();
    const input = session.ada.inputs.get(path);

    await session.ada.send(path, input);

    const { body: refused } = await choose(session).send(path, input);

    if (refused.status === "ok") {
      continue;
    }

    for (let turn = 0; turn < TURNS; turn += 1) {
      const other = await open();

      const both = await Promise.all([
        other.ada.send(path, input),
        choose(other).send(path, input),
      ]);

      if (both.every(({ body }) => body.status === "ok")) {
        say(
          `two at the same moment both hear ok, and one after the other the second hears ${refused.status}. Look and take in one step`,
        );

        return;
      }
    }
  }
};
