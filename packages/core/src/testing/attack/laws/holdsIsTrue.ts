import type { Holds } from "src/contract/types/Holds";
import { findThings } from "src/contract/utils/findThings";
import { isNewer } from "src/contract/utils/isNewer";
import { cut } from "src/testing/attack/cut";
import { isSame } from "src/testing/attack/isSame";
import type { Law } from "src/testing/attack/types/Law";

type Fields = { [name: string]: unknown };

/** What is wrong with one thing, as one query shows it before and after. */
const findLies = (
  { as, version }: Holds,
  { id, fields }: { id: unknown; fields: Fields },
  {
    place,
    was,
    is,
  }: { place: string; was: Fields | undefined; is: Fields | undefined },
) => {
  if (is === undefined) {
    return [];
  }

  if (as === "gone") {
    return [`says that ${cut(id)} is gone, and ${place} still has it`];
  }

  const other = Object.keys(fields).find(
    (name) => name in is && !isSame(fields[name], is[name]),
  );

  const lies: string[] = [];

  if (other !== undefined) {
    lies.push(
      `answers \`${other}\` with ${cut(fields[other])}, and ${place} has ${cut(is[other])} afterwards`,
    );
  }

  if (version === undefined || was === undefined || !(version in was)) {
    return lies;
  }

  if (!isSame(was, is) && !isNewer(is[version], was[version])) {
    lies.push(
      `changes something, and \`${version}\` stays at ${cut(was[version])}. The client keeps the old one then`,
    );
  }

  return lies;
};

/** What a write answers is shown everywhere at once, so it has to be what everybody sees afterwards. */
export const holdsIsTrue: Law = async ({
  path,
  operation: { kind, holds, input: schema, soon },
  queries,
  open,
  say,
}) => {
  if (kind === "query" || holds === null) {
    return;
  }

  const { ada } = await open();
  const input = ada.inputs.get(path);
  const shown = soon?.(schema.parse(input));

  if (shown !== undefined && !(holds.id in shown)) {
    say(`\`soon\` lacks \`${holds.id}\`, so nobody knows what to show it on`);
  }

  const before = await ada.see();
  const { body } = await ada.send(path, input);
  const after = await ada.see();

  const others = queries.filter(
    ({ operation }) => operation.holds?.thing === holds.thing,
  );

  const lies = findThings({ holds }, body["value"]).flatMap((thing) =>
    others.flatMap(({ path: place, operation }) => {
      const find = (view: unknown) =>
        findThings(operation, view).find(({ id }) => id === thing.id)?.fields;

      return findLies(holds, thing, {
        place,
        was: find(before[place]),
        is: find(after[place]),
      });
    }),
  );

  lies.forEach(say);
};
