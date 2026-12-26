/** One thing that an app that is out there would feel. */
export type Found = {
  path: string;
  /** In words, with an example. */
  what: string;
  /** `breaks` is sure. At `look`, somebody has to decide. */
  level: "breaks" | "look";
};
