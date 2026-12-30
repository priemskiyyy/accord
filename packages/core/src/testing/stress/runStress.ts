import type { Tree } from "src/contract/types/Tree";
import { demandDuration } from "src/guards/demandDuration";
import { findSample } from "src/testing/attack/findSample";
import { choose } from "src/testing/choose";
import { createChance } from "src/testing/createChance";
import { createFirst } from "src/testing/createFirst";
import { learn } from "src/testing/learn/learn";
import { createAsk } from "src/testing/stress/createAsk";
import { createRecord } from "src/testing/stress/createRecord";
import { createWitness } from "src/testing/stress/createWitness";
import { findLost } from "src/testing/stress/findLost";
import { runDevice } from "src/testing/stress/runDevice";
import type { Asker } from "src/testing/stress/types/Asker";
import type { RuntimeTrialOptions } from "src/testing/types/internal/RuntimeTrialOptions";
import type { Stressed } from "src/testing/types/Stressed";

/** The stress as the code sees it. `stress` gives it its types. */
export const runStress = async (
  api: Tree,
  {
    samples,
    create,
    sends = {},
    shared = [],
    forgets = [],
    only,
    devices = 8,
    turns = 50,
    loss = 0.05,
    seed = 1,
    patience = "30s",
    check = () => [],
    lasts,
  }: RuntimeTrialOptions,
): Promise<Stressed> => {
  const longest = demandDuration(patience, "patience");
  const time = lasts === undefined ? null : demandDuration(lasts, "time");
  const askings = choose(learn(api), only);

  for (const { path } of askings) {
    // A gap in the examples is said before anything is asked.
    findSample(samples, path);
  }

  const record = createRecord();
  const witness = createWitness(record.say);
  const world = await createFirst(create);

  const parts = {
    askings,
    sample: async (path: string, me: unknown) => findSample(samples, path)(me),
    ask: createAsk({
      world,
      sends,
      shared,
      patience: longest,
      record,
      witness,
    }),
    shared,
    record,
    witness,
  };

  const askers = Array.from({ length: devices }, (_, device): Asker => {
    if (device % 2 === 0) {
      return { who: "ada", person: world.ada, device };
    }

    return { who: "bob", person: world.bob, device };
  });

  try {
    const start = performance.now();

    const isOver = (turn: number) => {
      if (time === null) {
        return turn >= turns;
      }

      return performance.now() - start >= time;
    };

    await Promise.all(
      askers.map((asker) =>
        runDevice(asker, {
          ...parts,
          isOver,
          loss,
          chance: createChance(seed * 1_000 + asker.device),
        }),
      ),
    );

    const result = record.read(performance.now() - start);

    if (!askings.some(({ path }) => forgets.includes(path))) {
      await Promise.all(
        askers.slice(0, 2).map((asker) => findLost(asker, parts)),
      );
    }

    for (const text of await check(world)) {
      record.say(text);
    }

    return { ...result, found: record.read(0).found };
  } finally {
    await world.close?.();
  }
};
