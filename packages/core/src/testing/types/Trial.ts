import type { Attacked } from "src/testing/types/Attacked";
import type { Stressed } from "src/testing/types/Stressed";
import type { StressOptions } from "src/testing/types/StressOptions";

type Sizes = Pick<
  StressOptions<unknown, unknown>,
  "devices" | "turns" | "lasts" | "loss" | "seed" | "patience"
>;

/** Everything that has to be known to try an API, in one place. Each call says how much of it. */
export type Trial<Path extends string = string> = {
  attack: (options?: { only?: Path[] | undefined }) => Promise<Attacked>;
  stress: (
    options?: { only?: Path[] | undefined } & {
      [Name in keyof Sizes]?: Sizes[Name] | undefined;
    },
  ) => Promise<Stressed>;
};
