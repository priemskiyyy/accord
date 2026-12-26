import { fork } from "node:child_process";
import { watch } from "node:fs";
import path from "node:path";
import { findWritten } from "src/command/findWritten";
import { isGenerated } from "src/files/isGenerated";
import { readText } from "src/files/readText";

/** An editor writes a file in several steps. */
const QUIET = 100;

const isInside = (file: string, folder: string) =>
  file === folder || file.startsWith(`${folder}${path.sep}`);

/**
 * Generates in a process of its own, and again after every change. Node keeps every module that it has loaded, so the same process would see the old contract for ever.
 *
 * A contract imports schemas and guards from anywhere in the package, so all of it is watched, but not what was generated. The generated files may lie beside those that somebody writes, so their first lines say which they are.
 */
export const watchProject = async ({
  folder,
  out,
  contract,
  command,
  signal,
  say,
}: {
  folder: string;
  /** Where the generated files are. */
  out: string;
  /** Where the contract is. It may lie outside of the package. */
  contract: string;
  /** The file of this command. */
  command: string;
  signal: AbortSignal;
  say: (text: string) => void;
}) => {
  const state = { isRunning: false, isOld: false };

  const run = () => {
    if (state.isRunning) {
      state.isOld = true;

      return;
    }

    state.isRunning = true;
    state.isOld = false;

    fork(command, ["generate"], { cwd: folder, signal })
      .on("error", ({ name, message }) => {
        if (name !== "AbortError") {
          say(message);
        }
      })
      .on("close", () => {
        state.isRunning = false;

        if (state.isOld && !signal.aborted) {
          run();
        }
      });
  };

  const isOurs = async (file: string) => {
    if (!isInside(file, out)) {
      return false;
    }

    try {
      const text = await readText(file);

      return text !== null && isGenerated(text);
    } catch {
      // A folder. Whatever changes in it is said as well.
      return true;
    }
  };

  const touched = new Set<string>();

  const look = async () => {
    const files = [...touched];

    touched.clear();

    if (!(await Promise.all(files.map(isOurs))).every((is) => is)) {
      run();
    }
  };

  const roots = isInside(contract, folder) ? [folder] : [folder, contract];

  await new Promise<void>((done, fail) => {
    let timer: NodeJS.Timeout | undefined;

    for (const root of roots) {
      watch(root, { recursive: true, signal }, (_, name) => {
        const file = findWritten(root, name);

        if (file === null) {
          return;
        }

        touched.add(file);
        clearTimeout(timer);
        timer = setTimeout(() => {
          look().catch(fail);
        }, QUIET);
      });
    }

    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      done();
    });

    run();
  });

  return 0;
};
