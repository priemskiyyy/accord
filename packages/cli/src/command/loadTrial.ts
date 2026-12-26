import path from "node:path";
import type { Trial } from "@priemskiyyy/accord/testing";
import { isFields } from "@priemskiyyy/accord/tools";
import { readConfig } from "src/command/readConfig";
import type { Io } from "src/command/types/Io";
import { readText } from "src/files/readText";

const isTrial = (value: unknown): value is Trial =>
  isFields(value) &&
  typeof value["attack"] === "function" &&
  typeof value["stress"] === "function";

const HOW = `Write one:

  import { createTrial } from "@priemskiyyy/accord/testing";

  export default createTrial(api, { create, samples });`;

/** What the file for trials exports. */
export const loadTrial = async ({
  folder,
  load,
}: Pick<Io, "folder" | "load">) => {
  const { trial: name } = await readConfig(folder);
  const file = path.join(folder, name);

  if ((await readText(file)) === null) {
    throw new Error(`There is no ${name}. ${HOW}`);
  }

  const { default: trial } = await load(file);

  if (!isTrial(trial)) {
    throw new Error(`${name} exports no trial as its default. ${HOW}`);
  }

  return trial;
};
