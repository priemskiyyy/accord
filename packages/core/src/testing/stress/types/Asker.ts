/** Who asks: one device of one of the two people. */
export type Asker = {
  who: "ada" | "bob";
  person: unknown;
  /** Which device it is. */
  device: number;
};
