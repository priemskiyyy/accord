import type { Trial } from "@priemskiyyy/accord/testing";

type Sizes = NonNullable<Parameters<Trial["stress"]>[0]>;

/** How hard to press, as somebody typed it. */
export type StressOrder = {
  isJson: boolean;
  /** One run for each of these, so that one sees where it begins to be slow. */
  devices: number[];
  /** 95 of 100 answers have to come within so many milliseconds. */
  most: number | undefined;
  sizes: Omit<Sizes, "devices">;
};
