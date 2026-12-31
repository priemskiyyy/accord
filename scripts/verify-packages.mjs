import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "tsdown";
import ts from "typescript";
import { packages, workspace } from "./packages.mjs";

// Builds and packs every package as it would be published, installs the tarballs into an empty folder, and uses them there: once from a plain file on Node, and once as the shop of the examples, with the command.

// What RELEASING.md publishes. It is what was installed here, and not built again.
const release = path.join(workspace, ".artifacts/release");
const consumer = mkdtempSync(path.join(tmpdir(), "accord-consumer-"));

// What an app loads, minified and compressed, without Zod, React and TanStack Query. Somebody reads these numbers before they install anything. Raise one on purpose, not by accident.
const LARGEST = {
  "the contract": { entries: ["index", "guards"], bytes: 1_700 },
  "the client": { entries: ["client"], bytes: 2_850 },
  "the client with its cache and its hooks": {
    entries: ["client", "tanstack", "react"],
    bytes: 5_650,
  },
};

// Everything that the packages leave to the app. From this workspace, so that nothing is downloaded.
const NEIGHBOURS = {
  ".": [
    "zod",
    "hono",
    "effect",
    "postgres",
    "ts-pattern",
    "@tanstack/react-query",
    "react",
    "@types/node",
    "@types/react",
  ],
  "examples/shop": ["@hono/node-server"],
  "packages/d1": ["miniflare"],
  "packages/postgres": ["drizzle-orm", "kysely", "pg"],
};

const run = (command, args, cwd = consumer) => {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch (error) {
    throw new Error(
      `${command} ${args.join(" ")} failed:\n${error.stdout}\n${error.stderr}`,
      { cause: error },
    );
  }
};

const FORBIDDEN = [ts.SyntaxKind.AnyKeyword, ts.SyntaxKind.ReadonlyKeyword];

const verifyDeclaration = (file) => {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
  );

  const visit = (node) => {
    // `-readonly` takes one away.
    if (ts.isMappedTypeNode(node)) {
      assert(
        node.readonlyToken === undefined ||
          node.readonlyToken.kind === ts.SyntaxKind.MinusToken,
        `${file} adds readonly`,
      );
    }

    assert(
      !FORBIDDEN.includes(node.kind),
      `${file} exposes ${ts.SyntaxKind[node.kind]}`,
    );
    ts.forEachChild(node, visit);
  };

  visit(source);
};

const measure = async (entries) => {
  const source = path.join(consumer, "size.js");

  writeFileSync(
    source,
    entries
      .map((entry) => {
        const name = ["@priemskiyyy/accord", entry]
          .filter((part) => part !== "index")
          .join("/");

        return `export * from "${name}";`;
      })
      .join("\n"),
  );

  const { bundles } = await build({
    config: false,
    cwd: consumer,
    entry: [source],
    platform: "browser",
    minify: true,
    dts: false,
    write: false,
    // Or it empties `dist`.
    clean: false,
    deps: { alwaysBundle: [/^@priemskiy{3}\//] },
    logLevel: "error",
  });

  const code = bundles
    .flatMap(({ chunks }) => chunks.map(({ code: one = "" }) => one))
    .join("");

  assert(!/from\s*["']@priemskiy{3}/.test(code), "Accord itself is missing");

  return gzipSync(code).byteLength;
};

// Its declarations do not compile without all the databases that it knows. That is between Drizzle and its users.
const OF_DRIZZLE = /^\S*\/node_modules\/drizzle-orm\/\S+\(\d+,\d+\): error /;

/** Checks the app, and the declarations of every package that it loads. */
const compile = (compiler) => {
  const { status, stdout } = spawnSync(
    compiler,
    ["-p", ".", "--pretty", "false"],
    { cwd: consumer, encoding: "utf8" },
  );

  const errors = stdout
    .split("\n")
    .filter((line) => /^\S.*error TS\d+/.test(line));

  assert(status === 0 || errors.length > 0, `It did not run:\n${stdout}`);
  assert.deepEqual(
    errors.filter((line) => !OF_DRIZZLE.test(line)),
    [],
  );
};

/** Packs one folder, and gives back what is in it. */
const pack = (root, folder) => {
  mkdirSync(folder, { recursive: true });

  const [packed] = JSON.parse(
    run(
      "npm",
      ["pack", "--ignore-scripts", "--json", "--pack-destination", folder],
      root,
    ),
  );

  return {
    files: packed.files.map((file) => file.path),
    tarball: path.join(folder, packed.filename),
  };
};

const listEntries = ({ exports = {}, bin = {} }) =>
  [
    ...Object.values(exports).flatMap(({ types, import: entry }) => [
      types,
      entry,
    ]),
    ...Object.values(bin),
  ].map((file) => path.normalize(file));

try {
  rmSync(release, { recursive: true, force: true });
  run("pnpm", ["build"], workspace);

  const tarballs = packages.map(({ directory, manifest }) => {
    const root = path.join(workspace, directory);

    run("pnpm", ["exec", "publint", "--strict", directory], workspace);

    const { files, tarball } = pack(root, path.join(release, manifest.name));

    for (const required of ["README.md", "LICENSE", ...listEntries(manifest)]) {
      assert(files.includes(required), `${manifest.name} ships no ${required}`);
    }

    assert.deepEqual(
      files.filter((file) =>
        /^src\/|\.(?:test|fixture|contracts)\./.test(file),
      ),
      [],
      `${manifest.name} ships files that nobody needs`,
    );

    for (const field of ["dependencies", "optionalDependencies"]) {
      assert.equal(manifest[field], undefined, `${manifest.name} has ${field}`);
    }

    assert(
      manifest.scripts?.["lint:typescript"] !== undefined,
      `${manifest.name} has no lint:typescript, so nobody checks its types`,
    );

    for (const file of readdirSync(path.join(root, "dist"), {
      recursive: true,
    })) {
      const source = path.join(root, "dist", file);

      if (!/\.(?:js|d\.ts)$/.test(file)) {
        continue;
      }

      const text = readFileSync(source, "utf8");

      assert(!/from\s+["']src\//.test(text), `${file} kept the src alias`);

      if (file.endsWith(".d.ts")) {
        verifyDeclaration(source);
      }
    }

    const sum = createHash("sha256").update(readFileSync(tarball));

    writeFileSync(
      path.join(path.dirname(tarball), "SHA256SUMS"),
      `${sum.digest("hex")}  ${path.basename(tarball)}\n`,
    );

    return tarball;
  });

  // The shop as it is, but for what makes it a part of this workspace.
  cpSync(path.join(workspace, "examples/shop"), consumer, {
    recursive: true,
    filter: (file) => !/\/(?:node_modules|dist|test)$/.test(file),
  });

  const { accord } = JSON.parse(
    readFileSync(path.join(consumer, "package.json"), "utf8"),
  );

  writeFileSync(
    path.join(consumer, "package.json"),
    JSON.stringify({
      name: "consumer",
      private: true,
      type: "module",
      scripts: { accord: "accord" },
      accord,
    }),
  );

  const neighbours = Object.entries(NEIGHBOURS).flatMap(([root, names]) =>
    names.map((name) =>
      realpathSync(path.join(workspace, root, "node_modules", name)),
    ),
  );

  run("npm", [
    "install",
    "--offline",
    "--no-audit",
    "--no-fund",
    // The neighbours are links into the store of pnpm, and npm breaks when it looks for the peers of those.
    "--legacy-peer-deps",
    ...tarballs,
    ...neighbours,
  ]);

  // The command, on files that nobody has compiled.
  const accordCommand = (...args) =>
    run("npm", ["run", "--silent", "accord", "--", ...args]);

  const before = readFileSync(path.join(consumer, "src/api/api.ts"), "utf8");

  rmSync(path.join(consumer, "src/api"), { recursive: true });
  accordCommand("generate");
  assert.equal(
    readFileSync(path.join(consumer, "src/api/api.ts"), "utf8"),
    before,
  );
  assert.match(accordCommand("check"), /8 operations, and nothing breaks/);
  assert.match(accordCommand("attack"), /and nothing is wrong/);

  // As an app has it, and as a server of today has it, where Node runs the file as it is.
  cpSync(
    path.join(workspace, "scripts/consumer/plain.ts"),
    path.join(consumer, "plain.ts"),
  );
  assert.equal(
    run("node", ["plain.ts"]).trim(),
    "ok hello Ada | invalid name | stopped offline | 200 | nothing found",
  );

  cpSync(
    path.join(workspace, "scripts/consumer/d1.ts"),
    path.join(consumer, "d1.ts"),
  );
  assert.equal(run("node", ["d1.ts"]).trim(), "again, done | 1 row");

  // Two projects, because the shop says for all of its files which answers no screen ever sees.
  const projects = [
    ["plain.ts", "d1.ts"],
    ["accord.trial.ts", "src/**/*.ts", "src/web/*.tsx"],
  ].flatMap((include) =>
    [true, false].map((exactOptionalPropertyTypes) => ({
      include,
      exactOptionalPropertyTypes,
    })),
  );

  for (const { include, exactOptionalPropertyTypes } of projects) {
    writeFileSync(
      path.join(consumer, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          strict: true,
          exactOptionalPropertyTypes,
          skipLibCheck: false,
          noEmit: true,
          target: "es2022",
          module: "preserve",
          jsx: "react-jsx",
          lib: ["es2022", "dom", "dom.iterable"],
          types: ["node"],
          paths: { "@/*": ["./src/*"] },
        },
        include,
        // What belongs to Vite.
        exclude: ["src/vite-env.d.ts", "src/web/main.tsx"],
      }),
    );

    for (const compiler of [
      "node_modules/.bin/tsc",
      "tools/typescript-7/node_modules/.bin/tsc",
    ]) {
      compile(path.join(workspace, compiler));
    }
  }

  const sizes = [];

  for (const [name, { entries, bytes }] of Object.entries(LARGEST)) {
    const size = await measure(entries);

    assert(size <= bytes, `${name} has ${size} bytes, not ${bytes}`);
    sizes.push(`${name} has ${size} bytes`);
  }

  console.log(
    `${packages.length} packages: packed, installed, type-checked on TypeScript 6 and 7, and run on Node ${process.version}. Compressed, ${sizes.join(", ")}.`,
  );
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
