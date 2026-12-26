import { execFile } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import ts from "typescript";
import { packages, workspace } from "./packages.mjs";

// Compiles every `ts` and `tsx` fence of the READMEs and the docs, and runs what can run, so that an example cannot drift from what it shows.
//
// - A page is one application. A fence whose first line is `// src/guards.ts` is that module for the other fences, and what a page does not write itself is the file of `examples/shop`.
// - `expect-error=TS2322` requires that error. Such a fence is not run.
// - `only-types` is for what needs a database or a screen, and is not run either. The last line says how many there are.
// - A fence that imports Vitest is a test, and runs as one.

const output = path.join(workspace, ".artifacts", "snippets");
const fixtures = path.join(workspace, "scripts", "snippets");
const shop = path.join(workspace, "examples", "shop");
const FENCE = /^```(tsx?)(?: (.*))?$/;

// A fence that looks like code to a reader, and that nothing would compile.
const UNREAD =
  /^\s*(?:```|~~~)\W*(?:tsx?|[cm]ts|typescript|jsx?|[cm]js|javascript)\b/i;

const execute = promisify(execFile);
const failures = [];
const runnable = [];
let checked = 0;

const listMarkdown = (directory) =>
  readdirSync(path.join(workspace, directory), {
    recursive: true,
    withFileTypes: true,
  }).flatMap(({ name, parentPath }) => {
    if (!name.endsWith(".md") || /node_modules|\.vitepress/.test(parentPath)) {
      return [];
    }

    return [path.relative(workspace, path.join(parentPath, name))];
  });

const readFences = (file) => {
  const fences = [];
  let open = null;

  for (const [index, text] of readFileSync(path.join(workspace, file), "utf8")
    .split("\n")
    .entries()) {
    if (open !== null && text === "```") {
      fences.push(open);
      open = null;
      continue;
    }

    if (open !== null) {
      open.body.push(text);
      continue;
    }

    const [match, ending, properties = ""] = text.match(FENCE) ?? [];

    if (match !== undefined) {
      open = { file, line: index + 1, ending, properties, body: [] };
      continue;
    }

    if (UNREAD.test(text)) {
      failures.push(
        `${file}:${index + 1}: write this fence as \`\`\`ts at the start of the line, or nobody checks it`,
      );
    }
  }

  if (open !== null) {
    failures.push(`${file}:${open.line}: this fence never ends`);
  }

  return fences;
};

// What the shop adds to the types of Accord. A page may add its own.
const DECLARATIONS = ["src/server/gives.ts", "src/app/registered.ts"];

// A command has nothing that an example could import.
const libraries = packages.filter(
  ({ manifest }) => manifest.exports !== undefined,
);

rmSync(output, { recursive: true, force: true });

// `@priemskiyyy/accord/server` is `packages/core/dist/server.js`. `pnpm build` comes first.
const specifiers = Object.fromEntries(
  libraries.flatMap(({ directory, manifest }) =>
    Object.entries(manifest.exports).map(([entry, { import: file }]) => [
      path.posix.join(manifest.name, entry),
      path.join(workspace, directory, file),
    ]),
  ),
);

const { options } = ts.convertCompilerOptionsFromJson(
  {
    target: "ES2022",
    lib: ["ES2022", "DOM", "DOM.Iterable"],
    jsx: "react-jsx",
    module: "ESNext",
    moduleResolution: "Bundler",
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    verbatimModuleSyntax: true,
    skipLibCheck: true,
    noEmit: true,
    types: ["node"],
  },
  workspace,
);

const files = [
  "README.md",
  ...["docs", ...packages.map(({ directory }) => directory)].flatMap(
    listMarkdown,
  ),
];

const canRun = ({ ending, properties, body }) =>
  !properties.includes("only-types") &&
  (ending === "ts" || body.some((text) => text.endsWith('from "vitest";')));

for (const file of files) {
  const directory = path.join(output, file.replace(/\W+/g, "_"));
  const fences = readFences(file);
  const paths = new Set();

  for (const fence of fences) {
    const [, name] = fence.body[0]?.match(/^\/\/ ([\w/.-]+\.tsx?)$/) ?? [];

    const isTest = fence.body.some((text) => text.endsWith('from "vitest";'));
    const own = `line${fence.line}${isTest ? ".test" : ""}.${fence.ending}`;

    fence.path = path.join(directory, name ?? own);

    if (paths.has(fence.path)) {
      failures.push(`${file}:${fence.line}: a second fence is ${name} too`);
    }

    paths.add(fence.path);
    mkdirSync(path.dirname(fence.path), { recursive: true });
    writeFileSync(fence.path, `${fence.body.join("\n")}\nexport {};\n`);
  }

  const program = ts.createProgram({
    rootNames: [
      ...fences.map((fence) => fence.path),
      // Nobody can add to a module that no file imports.
      ...["client", "server"].map((entry) =>
        path.join(workspace, "packages/core/dist", `${entry}.d.ts`),
      ),
      ...DECLARATIONS.flatMap((name) =>
        paths.has(path.join(directory, name)) ? [] : [path.join(shop, name)],
      ),
    ],
    options: {
      ...options,
      paths: {
        ...Object.fromEntries(
          Object.entries(specifiers).map(([name, target]) => [
            name,
            [target.replace(/\.js$/, ".d.ts")],
          ]),
        ),
        // Only the shop has it.
        "@hono/node-server": [
          path.join(shop, "node_modules/@hono/node-server"),
        ],
        "@/*": [path.join(directory, "src/*"), path.join(shop, "src/*")],
      },
    },
  });

  const diagnostics = ts.getPreEmitDiagnostics(program);

  // What a fence takes from the shop has to be right as well, or it is `any`.
  for (const { file: source, messageText } of diagnostics) {
    if (source === undefined || source.fileName.startsWith(shop)) {
      failures.push(
        `${source?.fileName ?? file}: ${ts.flattenDiagnosticMessageText(messageText, "\n")}`,
      );
    }
  }

  for (const fence of fences) {
    const own = diagnostics.filter(
      (diagnostic) => diagnostic.file?.fileName === fence.path,
    );

    const codes = own.map(({ code }) => `TS${code}`);
    const [, expected] = fence.properties.match(/expect-error=(TS\d+)/) ?? [];

    checked += 1;

    if (expected === undefined && canRun(fence)) {
      runnable.push({ ...fence, directory });
    }

    if (expected !== undefined && codes.join() !== expected) {
      failures.push(
        `${file}:${fence.line}: expected ${expected}, got ${codes.join(", ") || "no error"}`,
      );
    }

    for (const { start, file: source, messageText, code } of own) {
      if (expected === `TS${code}`) {
        continue;
      }

      const { line } = source.getLineAndCharacterOfPosition(start ?? 0);

      failures.push(
        `${file}:${fence.line + line + 1}: TS${code} ${ts.flattenDiagnosticMessageText(messageText, "\n")}`,
      );
    }
  }
}

const vitest = path.join(workspace, "node_modules/vitest/vitest.mjs");
const register = path.join(fixtures, "register.mjs");

const config = path.join(fixtures, "vitest.config.mjs");

const run = async ({ file, line, path: target, directory }) => {
  const args = /\.test\.tsx?$/.test(target)
    ? [vitest, "run", "--config", config, "--root", directory, target]
    : ["--disable-warning=ExperimentalWarning", "--import", register, target];

  try {
    await execute(process.execPath, args, {
      cwd: directory,
      timeout: 60_000,
      env: {
        ...process.env,
        ACCORD_SNIPPET: JSON.stringify({ specifiers, directory, shop }),
      },
    });
  } catch (error) {
    failures.push(
      `${file}:${line}: does not run\n${error.stdout}\n${error.stderr}`,
    );
  }
};

if (failures.length === 0) {
  await Promise.all(runnable.map(run));
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

if (checked === 0) {
  console.error("There was no snippet to check.");
  process.exit(1);
}

console.log(
  `${checked} snippets of ${files.length} files compile. ${runnable.length} of them run, and ${checked - runnable.length} are only compiled.`,
);
