import { getMessage } from "src/command/getMessage";
import { readOrder } from "src/command/readOrder";
import { runAttack } from "src/command/runAttack";
import { runCheck } from "src/command/runCheck";
import { runGenerate } from "src/command/runGenerate";
import { runRelease } from "src/command/runRelease";
import { runStress } from "src/command/runStress";
import type { Io } from "src/command/types/Io";
import type { Order } from "src/command/types/Order";
import type { OrderOf } from "src/command/types/OrderOf";
import type { OrderParts } from "src/command/types/OrderParts";

const USAGE = `Usage: accord <command>

  generate           writes api.ts, hooks/, openapi.json and API.md from the
                     contract folder
  dev                does the same after every change
  check [--json]     for CI: is something old, and what would break an app that
                     is out there
  release [--force]  moves the lock. Run it when an app goes to the store
  attack [--json]    asks what a stranger, a neighbour and a bad network would
  stress [--json]    lets many devices ask at the same moment, and says how long
                     it took and whether all that they heard can be true

    --only a.b,c.d     only these operations
    --devices 8,32     how many ask at once, with one run for each number
    --turns 50         how many questions each of them has
    --lasts 30s        or for how long they go on
    --loss 0.05        how much the network loses
    --seed 1           the same seed asks the same questions
    --patience 30s     after this time there is no answer
    --most 200         95 of 100 answers have to come within so many ms

Where everything is stands in the package.json, and all of it may be left out:

  "accord": {
    "contract": "src/contract",
    "out": "src/api",
    "lock": "accord.lock.json",
    "trial": "accord.trial.ts",
    "ending": "",
    "hooks": true,
    "alias": { "@/": "src/" },
    "title": "My API"
  }

Exits with 0 when all is well, with 1 when there is something to do, and with 2
when it could not find out.`;

const RUNS: {
  [Type in keyof OrderParts]: (io: Io, order: OrderOf<Type>) => Promise<number>;
} = {
  help: async (io) => {
    io.out(USAGE);

    return 0;
  },
  generate: runGenerate,
  dev: (io) => io.watch(),
  check: runCheck,
  release: runRelease,
  attack: runAttack,
  stress: runStress,
};

const run = <Type extends keyof OrderParts>(io: Io, order: OrderOf<Type>) =>
  RUNS[order.type](io, order);

/** Does what somebody typed behind `accord`, and gives back the code to exit with. */
export const runCli = async (given: string[], io: Io) => {
  let order: Order;

  try {
    order = readOrder(given);
  } catch (error) {
    io.err(`${getMessage(error)}\n\n${USAGE}`);

    return 2;
  }

  try {
    return await run(io, order);
  } catch (error) {
    io.err(getMessage(error));

    return 2;
  }
};
