import { parseArgs } from "node:util";
import { readNumber } from "src/command/readNumber";
import { readDuration } from "src/command/readDuration";
import type { Order } from "src/command/types/Order";

/** What each command takes beside `--help`. */
const OPTIONS: { [name: string]: string[] } = {
  generate: [],
  dev: [],
  check: ["json"],
  release: ["force"],
  attack: ["only", "json"],
  stress: [
    "only",
    "devices",
    "turns",
    "lasts",
    "loss",
    "seed",
    "patience",
    "most",
    "json",
  ],
};

const readList = (text: string | undefined) =>
  text?.split(",").map((one) => one.trim());

const whole = { least: 1, isWhole: true };

/** Reads what somebody typed behind `accord`. It throws when that is no order. */
export const readOrder = (given: string[]): Order => {
  const { values, positionals } = parseArgs({
    args: given,
    allowPositionals: true,
    options: {
      json: { type: "boolean", default: false },
      force: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
      only: { type: "string" },
      devices: { type: "string" },
      turns: { type: "string" },
      lasts: { type: "string" },
      loss: { type: "string" },
      seed: { type: "string" },
      patience: { type: "string" },
      most: { type: "string" },
    },
  });

  const [name, ...rest] = positionals;

  if (values.help || name === "help") {
    return { type: "help" };
  }

  if (name === undefined) {
    throw new Error("Which command?");
  }

  const options = OPTIONS[name];

  if (options === undefined) {
    throw new Error(`There is no command "${name}".`);
  }

  if (rest.length > 0) {
    throw new Error(
      `"${name}" takes no "${rest.join(" ")}". Where the files are is said once, in "accord" of the package.json.`,
    );
  }

  for (const [option, value] of Object.entries(values)) {
    if (value !== false && !options.includes(option)) {
      throw new Error(`"${name}" takes no --${option}.`);
    }
  }

  const isJson = values.json;
  const only = readList(values.only);

  if (name === "check") {
    return { type: "check", isJson };
  }

  if (name === "release") {
    return { type: "release", isForced: values.force };
  }

  if (name === "attack") {
    return { type: "attack", isJson, only };
  }

  if (name === "stress") {
    return {
      type: "stress",
      isJson,
      devices: (readList(values.devices) ?? ["8"]).map((one) =>
        readNumber("devices", one, whole),
      ),
      most: readNumber("most", values.most, whole),
      sizes: {
        only,
        turns: readNumber("turns", values.turns, whole),
        lasts: readDuration("lasts", values.lasts),
        loss: readNumber("loss", values.loss, { least: 0, most: 0.9 }),
        seed: readNumber("seed", values.seed, { least: 0, isWhole: true }),
        patience: readDuration("patience", values.patience),
      },
    };
  }

  if (name === "dev") {
    return { type: "dev" };
  }

  return { type: "generate" };
};
