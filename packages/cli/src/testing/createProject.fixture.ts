import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Operation } from "@priemskiyyy/accord";
import { runCli } from "src/command/runCli";

/** A package on the disk. Its files are there, and what they export stands here, as a test has no loader of its own. */
export const createProject = async (
  contract: { [file: string]: unknown },
  accord?: object,
) => {
  const operations = new Map(Object.entries(contract));
  const folder = await mkdtemp(path.join(tmpdir(), "accord-"));

  const at = (file: string) => path.join(folder, file);

  const write = async (file: string, text: string) => {
    await mkdir(path.dirname(at(file)), { recursive: true });
    await writeFile(at(file), text);
  };

  const put = async (file: string, operation: Operation) => {
    operations.set(file, operation);
    await write(`src/contract/${file}`, "");
  };

  /** The file for trials, and what it exports. */
  const putTrial = async (trial: unknown, file = "accord.trial.ts") => {
    operations.set(`../../${file}`, trial);
    await write(file, "");
  };

  await write("package.json", JSON.stringify({ name: "shop", accord }));

  for (const file of operations.keys()) {
    await write(`src/contract/${file}`, "");
  }

  return {
    folder,
    write,
    put,
    putTrial,
    remove: async (file: string) => {
      operations.delete(file);
      await rm(at(`src/contract/${file}`));
    },
    read: (file: string) => readFile(at(file), "utf8"),
    /** Runs `accord`, and gives back everything that it said. */
    run: async (...given: string[]) => {
      const said: string[] = [];

      const code = await runCli(given, {
        folder,
        out: (text) => said.push(text),
        err: (text) => said.push(text),
        load: async (file) => {
          const operation = operations.get(
            path.relative(at("src/contract"), file).replaceAll("\\", "/"),
          );

          if (operation === "thrown") {
            // What a file throws that somebody else has written may be anything.
            AbortSignal.abort({ code: 7 }).throwIfAborted();
          }

          return { default: operation };
        },
        watch: async () => {
          said.push("watching");

          return 0;
        },
      });

      return { code, said: said.join("\n").replaceAll(folder, "<folder>") };
    },
    close: () => rm(folder, { recursive: true }),
  };
};
