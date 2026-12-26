import type { RuntimeCreate } from "src/testing/types/internal/RuntimeCreate";

/** The world in which no guard is told anything. That one has to be there. */
export const createFirst = async (create: RuntimeCreate) => {
  const world = await create(null);

  if (world === null) {
    throw new Error(
      "Accord: `create` made no world. It may only do that when it is told that a guard has to refuse.",
    );
  }

  return world;
};
