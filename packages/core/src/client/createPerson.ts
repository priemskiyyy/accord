/** Who uses the app now, and a way to hear when that is somebody else. */
export const createPerson = (
  who: () => string | null,
  watchWho: (tell: () => void) => () => void,
) => {
  const listeners = new Set<() => void>();
  let last: { who: string | null } | null = null;

  const tellAll = () => {
    for (const tell of [...listeners]) {
      tell();
    }
  };

  return {
    who: () => {
      const now = who();
      const isAnother = last !== null && last.who !== now;

      last = { who: now };

      if (isAnother) {
        // A moment later, because a screen may be drawn right now.
        queueMicrotask(tellAll);
      }

      return now;
    },
    watchWho: (tell: () => void) => {
      const stop = watchWho(tell);

      listeners.add(tell);

      return () => {
        listeners.delete(tell);
        stop();
      };
    },
  };
};
