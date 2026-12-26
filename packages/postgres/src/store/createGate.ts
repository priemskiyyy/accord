/** Lets so many in at the same moment. The others wait in a row. */
export const createGate = (most: number) => {
  const waiting = new Set<() => void>();
  let inside = 0;

  const enter = async () => {
    if (inside < most) {
      inside += 1;

      return;
    }

    await new Promise<void>((go) => {
      waiting.add(go);
    });
  };

  const leave = () => {
    const [next] = waiting;

    if (next === undefined) {
      inside -= 1;

      return;
    }

    // The place goes straight to the next one, so nobody can come in between.
    waiting.delete(next);
    next();
  };

  return async <Value>(run: () => Promise<Value>) => {
    await enter();

    try {
      return await run();
    } finally {
      leave();
    }
  };
};
