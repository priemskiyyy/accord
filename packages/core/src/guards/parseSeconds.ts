/** `"5s"` in milliseconds, or `null` when it is no whole number of seconds. */
export const parseSeconds = (time: string) => {
  const [, seconds] = /^([1-9]\d*)s$/.exec(time) ?? [];

  if (seconds === undefined) {
    return null;
  }

  return Number.parseInt(seconds, 10) * 1_000;
};
