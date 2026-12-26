import { findChange } from "src/testing/attack/findChange";
import { isSame } from "src/testing/attack/isSame";
import type { Law } from "src/testing/attack/types/Law";

/** Reading changes nothing, so a client may read as often as it likes. */
export const queriesOnlyRead: Law = async ({
  path,
  operation,
  open,
  hide,
  say,
}) => {
  if (operation.kind === "request") {
    return;
  }

  const { ada } = await open();

  const look = async () => {
    const { body } = await ada.send(path, ada.inputs.get(path));

    return hide(path, body["value"] ?? body);
  };

  const first = await look();
  const before = await ada.see();

  await look();

  const second = await look();

  if (
    !isSame(first, second) ||
    findChange(before, await ada.see(), []) !== undefined
  ) {
    say("is a query, and changes something");
  }
};
