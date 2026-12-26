import path from "node:path";
import { readConfig } from "src/command/readConfig";
import type { Config } from "src/command/types/Config";
import type { Io } from "src/command/types/Io";
import { collect } from "src/contract/collect";
import { generate } from "src/generate/generate";
import { createLock } from "src/lock/createLock";

const toPlan = ({ contract, out, ending, hooks, title }: Config) => {
  const between = path.posix.relative(
    out.replaceAll("\\", "/"),
    contract.replaceAll("\\", "/"),
  );

  return {
    contract: between.startsWith(".") ? between : `./${between}`,
    ending,
    hasHooks: hooks,
    title,
  };
};

/** What the contract says now, and where everything goes. */
export const loadProject = async ({
  folder,
  load,
}: Pick<Io, "folder" | "load">) => {
  const config = await readConfig(folder);
  const sources = await collect(path.join(folder, config.contract), load);

  return {
    out: path.join(folder, config.out),
    outName: config.out,
    lock: path.join(folder, config.lock),
    lockName: config.lock,
    files: generate(sources, toPlan(config)),
    now: createLock(sources.map((one) => [one.path, one.operation])),
  };
};
