import { execFile } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { packages, workspace } from "./packages.mjs";

// Plants one mistake at a time and asks the checks whether they notice. Works on copies, so a run that is killed leaves no mistake in the checkout.
//
// A test that fails now and then would notice everything. So whoever notices a mistake has to do it twice, and has to be green again without it.
//
//   pnpm test:mutation            all of them
//   pnpm test:mutation postgres   one file of scripts/mutants
//   pnpm test:mutation redirect   those with "redirect" in their name
//
// A mistake has a `before`, that stands in its file exactly once, and an `after`. `by` says who has to notice it: "types" for the contracts of the core, or else the tests in these folders.

const [wanted = ""] = process.argv.slice(2);
const lists = path.join(workspace, "scripts/mutants");

const mutants = readdirSync(lists).flatMap((file) => {
  const group = file.replace(".json", "");

  const { by, mutants: own } = JSON.parse(
    readFileSync(path.join(lists, file), "utf8"),
  );

  return own.map((one) => ({ by, ...one, group }));
});

// One for each run, or the second would delete what the first one works in.
const folder = path.join(workspace, ".artifacts", `mutation-${process.pid}`);
// Which test noticed a bug the last time. It is only asked first, and has to notice it again. When it does not, all of them run, which takes many times as long.
const memory = path.join(workspace, "scripts/noticed.json");

const noticed = existsSync(memory)
  ? JSON.parse(readFileSync(memory, "utf8"))
  : {};

// Whatever takes longer says nothing about the bug.
const LONGEST = 150_000;

const createCopy = (name) => {
  const copy = path.join(folder, name);

  mkdirSync(copy, { recursive: true });

  for (const entry of [
    "package.json",
    "vitest.config.ts",
    "tsconfig.json",
    "scripts",
    "tools/d1",
    "vendor",
  ]) {
    cpSync(path.join(workspace, entry), path.join(copy, entry), {
      recursive: true,
      filter: (source) => !source.endsWith("/node_modules"),
    });
  }

  cpSync(path.join(workspace, "packages"), path.join(copy, "packages"), {
    recursive: true,
    filter: (source) => !/\/(?:node_modules|dist)$/.test(source),
  });

  for (const { directory } of [{ directory: "." }, ...packages]) {
    const modules = path.join(directory, "node_modules");

    if (existsSync(path.join(workspace, modules))) {
      symlinkSync(path.join(workspace, modules), path.join(copy, modules));
    }
  }

  return copy;
};

/** Runs one test again. When its name finds none, that is "missed", and never "noticed". */
const createFilter = (by) => {
  const [file, ...names] = by.split(" > ");

  const words = names.map((name) =>
    name.replace(/[$()*+.?[\\\]^{|}]/g, "\\$&"),
  );

  // Vitest joins a group and its tests with a space, and a name may have a ">" of its own.
  return [file, "--testNamePattern", `^${words.join(" (?:> )?")}$`];
};

const runVitest = (copy, options) =>
  new Promise((resolve) => {
    execFile(
      process.execPath,
      [
        path.join(workspace, "node_modules/vitest/vitest.mjs"),
        "run",
        "--root",
        copy,
        ...options,
      ],
      { cwd: copy, timeout: LONGEST, env: { ...process.env, CI: "true" } },
      (error, stdout, stderr) => {
        const output = stripVTControlCharacters(`${stdout}\n${stderr}`);
        // A hook that ran out of time stands before them, and is no test that could be asked again.
        const failed = output.split(/ Failed Tests \d+ /).at(-1);

        const [, by = ""] =
          failed.match(/^ FAIL {1,9}(?:\|[\w-]+\| )?(\S.*)$/m) ?? [];

        if (error === null) {
          resolve({ status: "missed" });
        } else if (error.killed) {
          resolve({ status: "endless", output });
        } else if (by.includes(" > ") && /Tests +\d+ failed/.test(output)) {
          resolve({ status: "noticed", by, output });
        } else {
          // A bug that only breaks the build proves nothing about the tests.
          resolve({ status: "broken", output });
        }
      },
    );
  });

/** Stops at the first one that fails. When two fail at the same moment, Vitest names neither, and then all of them have to run. */
const runTests = async (copy, filter = []) => {
  const quick = await runVitest(copy, ["--bail=1", ...filter]);

  if (quick.status !== "broken") {
    return quick;
  }

  return runVitest(copy, filter);
};

/** The contracts say which code TypeScript has to refuse, and what the types are. A type that lets too much through is an error in one of them. */
const runTypes = (copy) =>
  new Promise((resolve) => {
    execFile(
      process.execPath,
      [path.join(workspace, "node_modules/typescript/bin/tsc"), "--noEmit"],
      { cwd: path.join(copy, "packages/core"), timeout: LONGEST },
      (error, stdout) => {
        if (error === null) {
          resolve({ status: "missed" });

          return;
        }

        const line = stdout
          .split("\n")
          .find((one) => /^src\/contracts\/.*error TS(?:2578|1360)/.test(one));

        if (line === undefined) {
          resolve({ status: "broken", output: stdout });
        } else {
          resolve({ status: "noticed", by: line.replace(/\).*/, ")") });
        }
      },
    );
  });

const findWhoNotices = async (copy, { group, name, by }) => {
  const known = noticed[`${group}: ${name}`];

  if (known !== undefined) {
    const answer = await runTests(copy, createFilter(known));

    if (answer.status === "noticed") {
      return answer;
    }
  }

  return runTests(copy, by);
};

const askTwice = async (copy, mutant) => {
  if (mutant.by === "types") {
    return { answer: await runTypes(copy), again: null };
  }

  const answer = await findWhoNotices(copy, mutant);

  if (answer.status !== "noticed") {
    return { answer, again: null };
  }

  return { answer, again: await runTests(copy, createFilter(answer.by)) };
};

const plant = async (copy, mutant) => {
  const { file, before, after } = mutant;
  const target = path.join(copy, file);
  const original = readFileSync(target, "utf8");

  if (original.split(before).length !== 2) {
    return { status: "moved" };
  }

  writeFileSync(
    target,
    original.replace(before, () => after),
  );

  let asked;

  try {
    asked = await askTwice(copy, mutant);
  } finally {
    writeFileSync(target, original);
  }

  const { answer, again } = asked;

  if (again === null) {
    return answer;
  }

  const without = await runTests(copy, createFilter(answer.by));

  if (again.status !== "noticed" || without.status !== "missed") {
    return { ...answer, status: "unclear" };
  }

  return answer;
};

rmSync(folder, { recursive: true, force: true });

const chosen = mutants.filter(
  ({ group, name }) => group === wanted || name.includes(wanted),
);

const queue = [...chosen];
const total = queue.length;
const failures = [];

const work = async (_, index) => {
  const copy = createCopy(`${index}`);

  for (;;) {
    const mutant = queue.shift();

    if (mutant === undefined) {
      return;
    }

    const answer = await plant(copy, mutant);

    if (answer.status === "noticed") {
      if (mutant.by !== "types") {
        noticed[`${mutant.group}: ${mutant.name}`] = answer.by;
      }

      console.log(
        `noticed  ${mutant.group}: ${mutant.name}\n         by ${answer.by}`,
      );
    } else {
      failures.push(
        `${answer.status}  ${mutant.group}: ${mutant.name} (${mutant.file})\n${answer.output ?? ""}`,
      );
    }
  }
};

// Every mistake is noticed by tests that fail anyway. All copies are the same, so one answers for them.
const untouched = createCopy("untouched");

for (const run of [runTypes, runTests]) {
  const { status, output } = await run(untouched);

  if (status !== "missed") {
    rmSync(folder, { recursive: true, force: true });
    console.error(`It fails without any mistake:\n${output}`);
    process.exit(1);
  }
}

await Promise.all(
  Array.from(
    { length: Math.min(total, Math.max(1, availableParallelism() - 1), 6) },
    work,
  ),
);
rmSync(folder, { recursive: true, force: true });
writeFileSync(memory, `${JSON.stringify(noticed, null, 2)}\n`);

if (failures.length > 0 || total === 0) {
  console.error(failures.join("\n") || `No mistake is named "${wanted}".`);
  process.exit(1);
}

console.log(`${total} planted mistakes, all of them noticed.`);
