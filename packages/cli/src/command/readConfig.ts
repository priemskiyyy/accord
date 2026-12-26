import path from "node:path";
import type { Config } from "src/command/types/Config";
import { readText } from "src/files/readText";
import { z } from "zod";

const configSchema = z.strictObject({
  contract: z.string().min(1).default("src/contract"),
  out: z.string().min(1).default("src/api"),
  lock: z.string().min(1).default("accord.lock.json"),
  trial: z.string().min(1).default("accord.trial.ts"),
  ending: z.enum(["", ".js", ".ts"]).default(""),
  hooks: z.boolean().default(true),
  alias: z.record(z.string(), z.string()).default({}),
  title: z.string().min(1).optional(),
});

const packageSchema = z.looseObject({
  name: z.string().optional(),
  accord: z.unknown().optional(),
});

const parsePackage = (text: string, file: string) => {
  try {
    return packageSchema.parse(JSON.parse(text));
  } catch (error) {
    throw new Error(`${file} could not be read.`, { cause: error });
  }
};

/** Reads `accord` in the `package.json`. All commands have to agree on it, so it is no option of one of them. */
export const readConfig = async (folder: string): Promise<Config> => {
  const file = path.join(folder, "package.json");
  const text = await readText(file);

  if (text === null) {
    throw new Error(
      `There is no package.json in ${folder}. Run it where your package is.`,
    );
  }

  const { name = "API", accord = {} } = parsePackage(text, file);
  const { success, data, error } = configSchema.safeParse(accord);

  if (!success) {
    const said = error.issues.map(({ path: at, message }) => {
      const place = ["accord", ...at].join(".");

      return `${place} in ${file}: ${message}`;
    });

    throw new Error(said.join("\n"));
  }

  return { ...data, title: data.title ?? name };
};
