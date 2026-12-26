import type { Law } from "src/testing/attack/types/Law";

/** Somebody who is not signed in hears the refusal of the door, whatever they send. Nothing of the input is looked at before. */
export const strangersStayOutside: Law = async ({
  path,
  operation: { needs },
  open,
  say,
}) => {
  const at = needs.findIndex(({ isDoor, name }) => isDoor && name !== "anyone");

  if (at < 0) {
    return;
  }

  const before = needs.slice(0, at + 1);
  const isRead = before.some(({ reads, sends }) => reads ?? sends);

  const allowed = [
    ...before.flatMap(({ fails }) => fails.map(({ code }) => code)),
    ...(isRead ? ["invalid"] : []),
  ];

  const { ada, stranger } = await open();

  for (const input of [ada.inputs.get(path), null, { a: 1 }]) {
    const { body } = await stranger.send(path, input);

    if (!allowed.includes(body.status)) {
      say(
        `a stranger hears ${body.status}, and should hear ${allowed.join(" or ")}`,
      );

      return;
    }
  }
};
