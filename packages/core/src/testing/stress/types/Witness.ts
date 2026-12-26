import type { createWitness } from "src/testing/stress/createWitness";

/** Who has seen everything. */
export type Witness = ReturnType<typeof createWitness>;
