import { createGate } from "src/store/createGate";

type Shared = { most: number; enter: ReturnType<typeof createGate> };

const gates = new WeakMap<object, Shared>();

/** One gate for all stores over the same client, because they share its connections. */
export const shareGate = (client: object, most: number) => {
  const had = gates.get(client);

  if (had === undefined) {
    const enter = createGate(most);

    gates.set(client, { most, enter });

    return enter;
  }

  if (had.most !== most) {
    throw new Error(
      `Accord: Two stores over the same client say ${had.most} and ${most} for \`atOnce\`. They share its connections, so say the same.`,
    );
  }

  return had.enter;
};
