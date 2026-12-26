const LONG = 80;

/** A value as somebody reads it in a message. */
export const cut = (value: unknown) => {
  if (value === undefined) {
    return "nothing";
  }

  const text = JSON.stringify(value);

  if (text.length <= LONG) {
    return text;
  }

  return `${text.slice(0, LONG)}…`;
};
