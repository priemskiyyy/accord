import { formatStressed } from "src/command/formatStressed";
import { loadTrial } from "src/command/loadTrial";
import type { Io } from "src/command/types/Io";
import type { StressOrder } from "src/command/types/StressOrder";

/** Lets many devices ask at the same moment, once for each number of them. */
export const runStress = async (
  io: Io,
  { isJson, devices, most, sizes }: StressOrder,
) => {
  const trial = await loadTrial(io);
  const all = [];

  for (const count of devices) {
    // One after the other, or each would slow the next one down.
    const stressed = await trial.stress({ ...sizes, devices: count });
    const { most: slow } = stressed.took;

    const found =
      most !== undefined && slow > most
        ? [
            ...stressed.found,
            `95 of 100 answers have to come within ${most} ms, and it took ${Math.ceil(slow)} ms`,
          ]
        : stressed.found;

    all.push({ devices: count, ...stressed, found });

    if (!isJson) {
      io.out(formatStressed({ ...stressed, found }, count));
    }
  }

  if (isJson) {
    io.out(JSON.stringify(all, null, 2));
  }

  return Math.min(1, all.flatMap(({ found }) => found).length);
};
