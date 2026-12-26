import type { Tree } from "src/contract/types/Tree";
import { list } from "src/contract/utils/list";
import { createOpen } from "src/testing/attack/createOpen";
import { findSample } from "src/testing/attack/findSample";
import { findUnsteady } from "src/testing/attack/findUnsteady";
import { hideFields } from "src/testing/attack/hideFields";
import { changesAreKnown } from "src/testing/attack/laws/changesAreKnown";
import { exampleWorks } from "src/testing/attack/laws/exampleWorks";
import { guardsRefuse } from "src/testing/attack/laws/guardsRefuse";
import { holdsIsTrue } from "src/testing/attack/laws/holdsIsTrue";
import { neighboursStayOutside } from "src/testing/attack/laws/neighboursStayOutside";
import { oneIsFirst } from "src/testing/attack/laws/oneIsFirst";
import { queriesOnlyRead } from "src/testing/attack/laws/queriesOnlyRead";
import { refusalsArrive } from "src/testing/attack/laws/refusalsArrive";
import { rubbishIsRefused } from "src/testing/attack/laws/rubbishIsRefused";
import { strangersStayOutside } from "src/testing/attack/laws/strangersStayOutside";
import { twiceIsOnce } from "src/testing/attack/laws/twiceIsOnce";
import { choose } from "src/testing/choose";
import { wait } from "src/testing/store/wait";
import type { Attacked } from "src/testing/types/Attacked";
import type { RuntimeTrialOptions } from "src/testing/types/internal/RuntimeTrialOptions";

const LAWS = [
  strangersStayOutside,
  neighboursStayOutside,
  guardsRefuse,
  rubbishIsRefused,
  queriesOnlyRead,
  twiceIsOnce,
  changesAreKnown,
  holdsIsTrue,
  refusalsArrive,
  oneIsFirst,
];

/** The attack as the code sees it. `attack` gives it its types. */
export const runAttack = async (
  api: Tree,
  { samples, create, sends = {}, shared = [], only }: RuntimeTrialOptions,
): Promise<Attacked> => {
  const found: string[] = [];
  const skipped: string[] = [];
  let asked = 0;

  const operations = list(api).map(([path, operation]) => ({
    path,
    operation,
  }));

  const queries = operations.filter(
    ({ operation }) => operation.kind === "query",
  );

  const unsteady = new Map<string, Set<string>>();

  const hide = (path: string, value: unknown) =>
    hideFields(value, unsteady.get(path) ?? new Set());

  const { open, openRefusing, close } = createOpen({
    operations,
    sample: async (path, me) => findSample(samples, path)(me),
    create,
    sends,
    hide,
    count: () => {
      asked += 1;
    },
  });

  /** Asks everything twice before anything has happened. */
  const findSteady = async () => {
    const { ada } = await open();
    const first = await ada.see();

    // A clock goes on in between.
    await wait(5);

    const second = await ada.see();

    for (const { path } of queries) {
      const fields = findUnsteady(first[path], second[path]);

      unsteady.set(path, fields);

      for (const field of fields) {
        skipped.push(
          `${path}: \`${field}\` is another one each time, so nobody can see whether something changes it`,
        );
      }
    }
  };

  try {
    await findSteady();
  } finally {
    await close();
  }

  for (const { path, operation } of choose(operations, only)) {
    const before = found.length;

    const told = {
      path,
      operation,
      operations,
      queries,
      shared,
      open,
      openRefusing,
      hide,
      say: (text: string) => {
        found.push(`${path}: ${text}`);
      },
      skip: (text: string) => {
        const line = `${path}: ${text}`;

        // One gap can stop several questions, and is one gap.
        if (!skipped.includes(line)) {
          skipped.push(line);
        }
      },
    };

    try {
      await exampleWorks(told);

      if (found.length > before) {
        // Whatever else is wrong would only say the same once more.
        continue;
      }

      for (const law of LAWS) {
        await law(told);
      }
    } finally {
      await close();
    }
  }

  return { found, skipped, asked };
};
