import type { Answer } from "src/contract/types/Answer";
import { isDone } from "src/server/isDone";
import type { Store } from "src/server/types/Store";

/** Keeps answers and counts in this process, for tests and for a server that is only one. It cannot take back what the work has done before it refused. */
export const memory = ({
  now = Date.now,
}: { now?: () => number } = {}): Store<null> => {
  const answers = new Map<
    string,
    { input: string; answer: Answer | null; at: number }
  >();

  const counts = new Map<string, { used: number; until: number }>();

  return {
    once: async ({ key, input }, work) => {
      const had = answers.get(key);

      if (had !== undefined) {
        if (had.input !== input) {
          return { status: "keyReused" };
        }

        if (had.answer === null) {
          return { status: "underWay" };
        }

        return { status: "again", answer: structuredClone(had.answer) };
      }

      answers.set(key, { input, answer: null, at: now() });

      try {
        const answer = await work(null);

        if (isDone(answer)) {
          answers.set(key, {
            input,
            answer: structuredClone(answer),
            at: now(),
          });
        } else {
          answers.delete(key);
        }

        return { status: "done", answer };
      } catch (error) {
        answers.delete(key);

        throw error;
      }
    },
    limit: async ({ name, most, long }) => {
      const until = (Math.floor(now() / long) + 1) * long;
      const had = counts.get(name);
      const used = had?.until === until ? had.used : 0;

      if (used >= most) {
        return until;
      }

      counts.set(name, { used: used + 1, until });

      return null;
    },
    forget: async (before) => {
      const old = [...answers].filter(
        ([, { answer, at }]) => answer !== null && at < before.getTime(),
      );

      for (const [key] of old) {
        answers.delete(key);
      }

      for (const [name, { until }] of [...counts]) {
        if (until <= now()) {
          counts.delete(name);
        }
      }

      return old.length;
    },
  };
};
