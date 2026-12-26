import { findAt } from "src/contract/utils/findAt";
import type { RuntimeSamples } from "src/testing/attack/types/RuntimeSamples";

type Sample = (me: unknown) => unknown;

const isSample = (one: RuntimeSamples | Sample): one is Sample =>
  typeof one === "function";

/** The example for one operation. The types refuse a gap, and this does for whoever got around them. */
export const findSample = (samples: RuntimeSamples, path: string) => {
  const sample = findAt(samples, path.split("."), isSample);

  if (sample === undefined) {
    throw new Error(`Accord: there is no example for "${path}".`);
  }

  return sample;
};
