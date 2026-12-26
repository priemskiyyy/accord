/** How long answers took, in milliseconds. */
export type Took = {
  /** Half of them were faster than this. */
  half: number;
  /** 95 of 100 were. */
  most: number;
  /** 99 of 100 were. */
  nearlyAll: number;
  longest: number;
};
