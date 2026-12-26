import type { Took } from "src/testing/types/Took";

/** What a list of times says, each in milliseconds. */
export const measure = (times: number[]): Took => {
  const sorted = [...times].sort((one, other) => one - other);

  const find = (part: number) =>
    sorted[Math.min(Math.floor(sorted.length * part), sorted.length - 1)] ?? 0;

  return {
    half: find(0.5),
    most: find(0.95),
    nearlyAll: find(0.99),
    longest: find(1),
  };
};
