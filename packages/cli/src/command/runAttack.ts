import { loadTrial } from "src/command/loadTrial";
import type { Io } from "src/command/types/Io";
import type { OrderParts } from "src/command/types/OrderParts";

/** Tries everything that a stranger, a neighbour and a bad network would. */
export const runAttack = async (
  io: Io,
  { isJson, only }: OrderParts["attack"],
) => {
  const trial = await loadTrial(io);
  const attacked = await trial.attack({ only });
  const { found, skipped, asked } = attacked;
  const code = Math.min(1, found.length);

  if (isJson) {
    io.out(JSON.stringify(attacked, null, 2));

    return code;
  }

  for (const text of found) {
    io.out(`wrong    ${text}`);
  }

  for (const text of skipped) {
    io.out(`skipped  ${text}`);
  }

  if (code === 0) {
    io.out(`${asked} questions, and nothing is wrong.`);
  }

  return code;
};
