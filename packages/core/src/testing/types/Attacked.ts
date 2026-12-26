/** What an attack found. */
export type Attacked = {
  /** What is wrong, in words. Expect it to be empty. */
  found: string[];
  /** What could not be tried, and why. Expect this to be empty too, or nobody looks at it. */
  skipped: string[];
  /** How many questions were asked. */
  asked: number;
};
