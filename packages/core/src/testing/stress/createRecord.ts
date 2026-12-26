import { measure } from "src/testing/stress/measure";
import type { Stressed } from "src/testing/types/Stressed";

/** Writes down every answer, and what is wrong. */
export const createRecord = () => {
  const found = new Set<string>();
  const answers: { path: string; status: string; took: number }[] = [];

  const count = (path: string) => {
    const said: { [status: string]: number } = {};

    for (const one of answers) {
      if (one.path === path) {
        said[one.status] = (said[one.status] ?? 0) + 1;
      }
    }

    return said;
  };

  return {
    say: (text: string) => {
      found.add(text);
    },
    write: (path: string, status: string, took: number) => {
      answers.push({ path, status, took });
    },
    read: (long: number): Stressed => {
      const paths = [...new Set(answers.map(({ path }) => path))].sort();

      return {
        found: [...found],
        asked: answers.length,
        perSecond: Math.round((answers.length * 1000) / Math.max(long, 1)),
        took: measure(answers.map(({ took }) => took)),
        operations: Object.fromEntries(
          paths.map((path) => {
            const times = answers.flatMap((one) => {
              if (one.path !== path) {
                return [];
              }

              return [one.took];
            });

            return [
              path,
              { asked: times.length, took: measure(times), said: count(path) },
            ];
          }),
        ),
      };
    },
  };
};
