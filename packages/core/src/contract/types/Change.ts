/** What a write says to every other device: which one it was, and nothing of what is in it. */
export type Change = {
  /** The operation: `"folders.rename"`. */
  path: string;
  /** Whether something does not exist any more. What lies in the folders below it is gone too. */
  isGone: boolean;
};
