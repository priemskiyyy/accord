type Gate = { path: string; isOpen: Promise<void>; open: () => void };

const createGate = (path: string): Gate => {
  const waiting = new Set<() => void>();

  const isOpen = new Promise<void>((resolve) => {
    waiting.add(resolve);
  });

  return {
    path,
    isOpen,
    open: () => {
      for (const go of waiting) {
        go();
      }
    },
  };
};

/** Lets those wait who ask for something that is held. */
export const createGates = () => {
  let held: Gate[] = [];

  return {
    hold: (path: string) => {
      const gate = createGate(path);

      held = [...held, gate];

      return () => {
        held = held.filter((one) => one !== gate);
        gate.open();
      };
    },
    pass: async (path: string) => {
      await Promise.all(
        held.flatMap((one) => {
          if (one.path !== path) {
            return [];
          }

          return [one.isOpen];
        }),
      );
    },
    reset: () => {
      for (const { open } of held) {
        open();
      }

      held = [];
    },
  };
};
