import { formatFound } from "src/command/formatFound";
import { loadProject } from "src/command/loadProject";
import type { Io } from "src/command/types/Io";
import { findOld } from "src/files/findOld";
import { readText } from "src/files/readText";
import { compareLocks } from "src/lock/compareLocks";
import { parseLock } from "src/lock/parseLock";

/** For CI. Says what is old, and what would break an app that is out there. */
export const runCheck = async (io: Io, { isJson }: { isJson: boolean }) => {
  const { out, outName, lock, lockName, files, now } = await loadProject(io);
  const old = (await findOld(out, files)).map((name) => `${outName}/${name}`);
  const text = await readText(lock);
  const hasLock = text !== null;
  const found = hasLock ? compareLocks(parseLock(text, lockName), now) : [];
  const broken = found.filter(({ level }) => level === "breaks").length;

  const code = Math.min(1, old.length + broken);

  if (isJson) {
    io.out(JSON.stringify({ old, found, hasLock }, null, 2));

    return code;
  }

  if (old.length > 0) {
    io.out(old.map((name) => `old     ${name}`).join("\n"));
    io.out("\nRun `accord generate`, and commit what it writes.\n");
  }

  if (found.length > 0) {
    io.out(formatFound(found));
  }

  if (broken > 0) {
    io.out(
      "\nAn app that is out there would break. Keep the old way beside the new one until nobody has that app any more.",
    );
  }

  if (!hasLock) {
    io.out(
      `hint    There is no ${lockName}, so nobody knows what an app that is out there understands. Run \`accord release\` when one goes to the store.`,
    );
  }

  if (code === 0) {
    const end =
      found.length > 0
        ? "nothing surely breaks. Look at what stands above."
        : "nothing breaks.";

    io.out(`${Object.keys(now.operations).length} operations, and ${end}`);
  }

  return code;
};
