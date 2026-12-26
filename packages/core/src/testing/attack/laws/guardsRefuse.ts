import type { Guard } from "src/contract/types/Guard";
import { nameGuard } from "src/contract/utils/nameGuard";
import type { Law } from "src/testing/attack/types/Law";

/** These come with Accord, and look at a clock and not at a person. */
const OURS = ["once", "limit", "within"];

/** Whether nothing but the person can say if it refuses. A door is tried with a stranger, what reads an id with a neighbour, and what the client sends belongs to the app. */
const isAboutPerson = ({ name, isDoor, reads, sends, fails }: Guard) =>
  !isDoor &&
  reads === null &&
  sends === null &&
  fails.length > 0 &&
  !OURS.includes(name);

/** A guard that looks at the person, such as `admin`, refuses somebody. Nobody but the app knows whom, so the world has to have them. */
export const guardsRefuse: Law = async ({
  path,
  operation: { needs },
  operations,
  open,
  say,
  skip,
}) => {
  const { refused } = await open();

  /** One gap is said once, and not for each operation that has the guard. */
  const isFirst = (name: string) =>
    operations.find(({ operation }) =>
      operation.needs.some((guard) => nameGuard(guard) === name),
    )?.path === path;

  for (const guard of needs) {
    const name = nameGuard(guard);
    const side = refused[name] ?? refused[guard.name];

    if (side === undefined) {
      if (isAboutPerson(guard) && isFirst(name)) {
        skip(
          `nobody in this world is refused by \`${name}\`, so nobody has seen that it refuses. Give it somebody in \`refused\``,
        );
      }

      continue;
    }

    const allowed = guard.fails.map(({ code }) => code);
    const { body } = await side.send(path, side.inputs.get(path));

    if (!allowed.includes(body.status)) {
      say(
        `somebody whom \`${name}\` has to refuse hears ${body.status}, and should hear ${allowed.join(" or ")}`,
      );
    }
  }
};
