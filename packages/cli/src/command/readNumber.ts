const formatRange = (least: number, most: number | undefined) => {
  if (most === undefined) {
    return `${least} or more`;
  }

  return `${least} to ${most}`;
};

type Range = { least: number; most?: number; isWhole?: boolean };

/** What is no number is not within anything. */
const isFine = (
  value: number,
  { least, most = Number.POSITIVE_INFINITY, isWhole = false }: Range,
) => {
  if (isWhole && !Number.isInteger(value)) {
    return false;
  }

  return value >= least && value <= most;
};

/** The number behind an option. What was not typed stays so, and what is no number for it throws. */
export function readNumber(name: string, text: string, range: Range): number;

export function readNumber(
  name: string,
  text: string | undefined,
  range: Range,
): number | undefined;

export function readNumber(
  name: string,
  text: string | undefined,
  range: Range,
) {
  if (text === undefined) {
    return undefined;
  }

  const value = /^\d+(?:\.\d+)?$/.test(text)
    ? Number.parseFloat(text)
    : Number.NaN;

  if (!isFine(value, range)) {
    const { least, most, isWhole = false } = range;

    throw new Error(
      `--${name} takes ${isWhole ? "a whole number" : "a number"}, ${formatRange(least, most)}, and not "${text}".`,
    );
  }

  return value;
}
