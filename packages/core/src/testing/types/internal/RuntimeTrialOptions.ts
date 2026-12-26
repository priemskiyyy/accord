import type { Seconds } from "src/guards/types/Seconds";
import type { RuntimeSamples } from "src/testing/attack/types/RuntimeSamples";
import type { RuntimeCreate } from "src/testing/types/internal/RuntimeCreate";
import type { World } from "src/testing/types/World";

/** Everything that `attack` and `stress` can be told, as the code sees it. */
export type RuntimeTrialOptions = {
  samples: RuntimeSamples;
  create: RuntimeCreate;
  sends?: { [guard: string]: unknown };
  shared?: string[];
  forgets?: string[];
  check?: (world: World<unknown>) => Promise<string[]> | string[];
  only?: string[] | undefined;
  devices?: number | undefined;
  turns?: number | undefined;
  lasts?: Seconds | undefined;
  loss?: number | undefined;
  seed?: number | undefined;
  patience?: Seconds | undefined;
};
