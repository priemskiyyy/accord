import type { z } from "zod";

/** A schema of Zod 4. The rest of Accord names only this type, so that another library could stand here later. */
export type Schema<Output = unknown, Input = unknown> = z.ZodType<
  Output,
  Input
>;
