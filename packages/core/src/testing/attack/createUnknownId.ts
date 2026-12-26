const change = (letter: string, by: number) => {
  if (/\d/.test(letter)) {
    return `${(Number.parseInt(letter, 10) + by) % 10}`;
  }

  const first = /[a-z]/.test(letter) ? 97 : 65;

  if (!/[a-z]/i.test(letter)) {
    return letter;
  }

  return String.fromCharCode(
    first + ((letter.charCodeAt(0) - first + by) % 26),
  );
};

/** An id that looks like this one and that nothing has. `isGood` says whether the contract would take it. */
export const createUnknownId = (
  id: string | number,
  isGood: (id: string | number) => boolean,
) => {
  if (typeof id === "number") {
    return [id + 1_000_003, id + 13, id - 13].find(isGood);
  }

  // The end of an id is what is random in it.
  const candidates = [6, 4, 3, 2, 1].flatMap((long) =>
    [7, 3, 1].map(
      (by) =>
        id.slice(0, -long) +
        id.slice(-long).replaceAll(/./g, (letter) => change(letter, by)),
    ),
  );

  return candidates.find((one) => one !== id && isGood(one));
};
