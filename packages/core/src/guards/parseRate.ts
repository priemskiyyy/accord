const LENGTHS = {
  minute: 60_000,
  hour: 3_600_000,
  day: 86_400_000,
};

const isUnit = (word: string | undefined): word is keyof typeof LENGTHS =>
  word !== undefined && Object.hasOwn(LENGTHS, word);

/** `"60 per minute"` as numbers, or `null` when it is no rate. `long` is in milliseconds. */
export const parseRate = (rate: string) => {
  const [, most = "", unit] = /^([1-9]\d*) per (\w+)$/.exec(rate) ?? [];

  if (!isUnit(unit)) {
    return null;
  }

  return { most: Number.parseInt(most, 10), long: LENGTHS[unit] };
};
