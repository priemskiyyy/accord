/* v8 ignore file -- this is the process itself, which no test can import. The tests of the command run it as somebody would. */
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isFields } from "@priemskiyyy/accord/tools";
import { createResolve } from "src/command/createResolve";
import { getMessage } from "src/command/getMessage";
import { readConfig } from "src/command/readConfig";
import { runCli } from "src/command/runCli";
import { watchProject } from "src/command/watchProject";

const folder = process.cwd();
const stop = new AbortController();

let isReady = false;

/** The names for folders are in the `package.json`, so it is read before the first module. */
const prepare = async () => {
  if (isReady) {
    return;
  }

  const { alias } = await readConfig(folder);

  registerHooks({ resolve: createResolve(folder, alias) });
  isReady = true;
};

process.on("SIGINT", () => {
  stop.abort();
});

// Something that a contract has begun may break after it was read. That is no answer to the question of the command, so it is not 1.
process.on("unhandledRejection", (reason) => {
  process.stderr.write(
    `Something that the contract has begun has broken: ${getMessage(reason)}\n`,
  );
  process.exit(2);
});

// Whoever reads the output may stop in the middle, as `head` does.
process.stdout.on("error", () => {});
process.stderr.on("error", () => {});

const code = await runCli(process.argv.slice(2), {
  folder,
  out: (text) => {
    process.stdout.write(`${text}\n`);
  },
  err: (text) => {
    process.stderr.write(`${text}\n`);
  },
  load: async (file) => {
    await prepare();

    const { href } = pathToFileURL(file);
    const loaded: unknown = await import(href);

    if (!isFields(loaded)) {
      return {};
    }

    return { default: loaded["default"] };
  },
  watch: async () => {
    const { out, contract } = await readConfig(folder);

    return watchProject({
      folder,
      out: path.join(folder, out),
      contract: path.resolve(folder, contract),
      command: fileURLToPath(import.meta.url),
      signal: stop.signal,
      say: (text) => {
        process.stderr.write(`${text}\n`);
      },
    });
  },
});

// What the contract imports may hold a connection open, and nobody waits for that. Only for the output.
await new Promise((done) => {
  process.stdout.write("", done);
});
await new Promise((done) => {
  process.stderr.write("", done);
});

process.exit(code);
