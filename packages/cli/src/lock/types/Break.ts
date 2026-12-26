/** Something that the one side sends and the other side refuses. */
export type Break = {
  /** The field: `"items[].color"`, or nothing for the whole. */
  at: string;
  /** A whole value that is refused, as somebody could send it. */
  value: unknown;
  /** Whether this value was held against both sides at its place. Otherwise the two could not be compared. */
  isSure: boolean;
  /** The rule that nobody here can read, when it is the only thing that is new. */
  rule: string | null;
};
