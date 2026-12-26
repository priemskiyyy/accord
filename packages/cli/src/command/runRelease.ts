import { writeFile } from "node:fs/promises";
import { formatFound } from "src/command/formatFound";
import { loadProject } from "src/command/loadProject";
import type { Io } from "src/command/types/Io";
import { readText } from "src/files/readText";
import { compareLocks } from "src/lock/compareLocks";
import { parseLock } from "src/lock/parseLock";

/** Moves the lock to what the contract says now. */
export const runRelease = async (
  io: Io,
  { isForced }: { isForced: boolean },
) => {
  const { lock, lockName, now } = await loadProject(io);
  const text = await readText(lock);

  const found =
    text === null || isForced
      ? []
      : compareLocks(parseLock(text, lockName), now);

  const breaks = found.filter(({ level }) => level === "breaks");

  if (breaks.length > 0) {
    io.err(formatFound(breaks));
    io.err(
      `\n${lockName} stays as it is, because the app before this one would break, and nobody would hear of it again. When nobody has that app any more: \`accord release --force\`.`,
    );

    return 1;
  }

  await writeFile(lock, `${JSON.stringify(now, null, 1)}\n`);
  io.out(
    `${lockName} says what an app understands that is built now: ${Object.keys(now.operations).length} operations. Commit it.`,
  );

  return 0;
};
