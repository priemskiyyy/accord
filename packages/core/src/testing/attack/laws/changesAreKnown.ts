import { findHome } from "src/contract/utils/findHome";
import { touches } from "src/contract/utils/touches";
import { isSame } from "src/testing/attack/isSame";
import type { Law } from "src/testing/attack/types/Law";

/** The client asks again exactly what a write has touched, so whatever changes has to be named. */
export const changesAreKnown: Law = async ({
  path,
  operation: { kind, holds },
  queries,
  open,
  say,
}) => {
  if (kind === "query") {
    return;
  }

  const { ada } = await open();
  const before = await ada.see();

  await ada.send(path, ada.inputs.get(path));

  const after = await ada.see();

  for (const query of queries) {
    const isTouched = touches(
      { path, isGone: holds?.as === "gone" },
      { path: query.path, from: query.operation.from },
    );

    if (!isSame(before[query.path], after[query.path]) && !isTouched) {
      say(
        `changes ${query.path}, which does not say from: ["${findHome(path)}"]`,
      );
    }
  }
};
