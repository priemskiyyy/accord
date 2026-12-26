// Runs the built command on a copy of the example, as somebody would in CI: every kind of break has to fail, and has to be said in words.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import {
  cp,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { workspace } from "./packages.mjs";

const example = path.join(workspace, "examples/shop");
const command = path.join(workspace, "packages/cli/dist/accord.js");

const folder = await mkdtemp(path.join(tmpdir(), "accord-shop-"));

await cp(example, folder, {
  recursive: true,
  filter: (file) => !file.includes("node_modules"),
});
await symlink(
  path.join(example, "node_modules"),
  path.join(folder, "node_modules"),
);

const run = (...given) => {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [command, ...given],
    { cwd: folder, encoding: "utf8" },
  );

  return { code: status, said: `${stdout}${stderr}` };
};

const contract = (file) => path.join(folder, "src", file);

/** Changes a file, looks what the check says, and puts it back. */
const bend = async (file, from, to, look) => {
  const text = await readFile(contract(file), "utf8");

  assert(text.includes(from), `${file} has no ${from} any more`);
  await writeFile(contract(file), text.replace(from, to));

  try {
    return await look();
  } finally {
    await writeFile(contract(file), text);
  }
};

const KINDS = [
  {
    kind: "a new field that has to be there",
    file: "contract/folders/rename.ts",
    from: "name: Name }",
    to: "name: Name, color: z.string() }",
    code: 1,
    says: /^breaks {2}folders\.rename .* an old app sends \{.*\}, and `color` is refused$/m,
  },
  {
    kind: "a rule that is stricter",
    file: "schemas.ts",
    from: "max(40)",
    to: "max(20)",
    code: 1,
    says: /^breaks {2}folders\.create .* an old app sends \{"name":"x{20}.*"\}, and `name` is refused$/m,
  },
  {
    kind: "a field of an answer that is gone",
    file: "schemas.ts",
    from: "  name: z.string(),\n",
    to: "",
    code: 1,
    says: /^breaks {2}folders\.list .* an old app hears \[\{.*\}\], and cannot read `\[\]\.name`$/m,
  },
  {
    kind: "a field of an answer that is something else",
    file: "contract/widget/get.ts",
    from: "quotes: z.int()",
    to: "quotes: z.number()",
    code: 1,
    says: /^breaks {2}widget\.get .* an old app hears \{"folders":0,"quotes":0\.5\}, and cannot read `quotes`$/m,
  },
  {
    kind: "an operation that is gone",
    file: "contract/folders/get.ts",
    from: "export default query({",
    to: "export default request({",
    code: 1,
    says: /^breaks {2}folders\.get .* was a query and is a request now$/m,
  },
  {
    kind: "a guard that wants something of the client",
    file: "contract/folders/delete.ts",
    from: "needs: [signedIn, once, mine]",
    to: "needs: [signedIn, version, once, mine]",
    code: 1,
    says: /^breaks {2}folders\.delete .* now needs `version`, which an old app does not send$/m,
  },
  {
    kind: "other data of a failure",
    file: "contract/folders/create.ts",
    from: "most: z.int()",
    to: "most: z.string()",
    code: 1,
    says: /^breaks {2}folders\.create .* `folderLimit` says \{"most":""\}, and an old app cannot read `most`$/m,
  },
  {
    kind: "a request that is done twice now",
    file: "contract/folders/create.ts",
    from: "needs: [signedIn, once, ",
    to: "needs: [signedIn, ",
    code: 1,
    says: /^breaks {2}folders\.create .* can no longer be sent twice, and an old app sends it again when an answer is lost$/m,
  },
  {
    kind: "a rule that nobody can read",
    file: "schemas.ts",
    from: "max(40)",
    to: 'max(40).refine((name) => name !== "all")',
    code: 0,
    says: /^look {4}folders\.create .* `name` has a rule now that nobody here can read: refused by \(name\) => name !== "all"$/m,
  },
  {
    kind: "a failure that nobody knew",
    file: "contract/widget/get.ts",
    from: "fails: []",
    to: 'fails: [failure("asleep", 503)]',
    code: 0,
    says: /^look {4}widget\.get .* can fail with `asleep`, which an old app does not know\. It hears `stopped`$/m,
  },
  {
    kind: "one more of the values that may grow",
    file: "schemas.ts",
    from: '"brave"]',
    to: '"brave", "sad"]',
    code: 0,
    says: /operations, and nothing breaks\.$/m,
  },
];

/** A name that the change needs, and that the file does not import yet. */
const addImports = async (file) => {
  const text = await readFile(contract(file), "utf8");
  let next = text;

  for (const [name, source] of [
    ["request", "@priemskiyyy/accord"],
    ["failure", "@priemskiyyy/accord"],
    ["version", "@/guards"],
  ]) {
    const isUsed = new RegExp(`(?:[\\s[,(]|default )${name}[(,\\]]`).test(
      next.replaceAll(/import .*;/g, ""),
    );

    const isThere = new RegExp(`import .*\\b${name}\\b`).test(next);

    if (isUsed && !isThere) {
      next = `import { ${name} } from "${source}";\n${next}`;
    }
  }

  await writeFile(contract(file), next);
};

const watchChanges = async () => {
  const child = spawn(process.execPath, [command, "dev"], { cwd: folder });
  const heard = [];

  child.stdout.on("data", (text) => heard.push(`${text}`));
  child.stderr.on("data", (text) => heard.push(`${text}`));

  const hear = async (part) => {
    const until = Date.now() + 20_000;

    while (!heard.join("").includes(part)) {
      if (Date.now() > until) {
        throw new Error(`accord dev never said "${part}": ${heard.join("")}`);
      }

      await new Promise((done) => {
        setTimeout(done, 50);
      });
    }
  };

  try {
    await hear("Everything is as the contract says.");
    heard.length = 0;
    // Not in the contract folder, but what lies there imports it.
    await bend("schemas.ts", "max(40)", "max(41)", () =>
      hear("wrote    src/api/openapi.json"),
    );
    heard.length = 0;
    await hear("wrote    src/api/openapi.json");
  } finally {
    const ended = new Promise((done) => {
      child.on("close", done);
    });

    child.kill("SIGINT");
    assert.equal(await ended, 0, "accord dev ends well when somebody stops it");
  }
};

/** What a file of the contract has begun may break when it was read long ago. */
const breakLater = () =>
  bend(
    "contract/widget/get.ts",
    "export default",
    'Promise.reject(new Error("no connection"));\n\nexport default',
    async () => {
      const { code, said } = run("check");

      assert.match(
        said,
        /^Something that the contract has begun has broken: no connection$/m,
      );
      assert.equal(code, 2);
    },
  );

const HOLE = [
  "server/createGuards.ts",
  "if (folder?.owner !== user.id) {",
  "if (folder === undefined) {",
];

/** The shop runs behind its real HTTP here, once as it is and once with a hole in its most important rule. docs/testing.md quotes what is said then. */
const tryIt = async () => {
  const attacked = run("attack");

  assert.match(attacked.said, /^\d{3} questions, and nothing is wrong\.$/m);
  assert.equal(attacked.code, 0);

  const stressed = run("stress", "--devices", "4,8", "--turns", "20", "--json");
  const both = JSON.parse(stressed.said);

  assert.deepEqual(
    both.map(({ devices, found }) => ({ devices, found })),
    [
      { devices: 4, found: [] },
      { devices: 8, found: [] },
    ],
  );
  assert(both[1].asked > both[0].asked);
  assert.equal(stressed.code, 0);

  await bend(...HOLE, async () => {
    const { code, said } = run("attack");

    for (const line of [
      "wrong    folders.get: a neighbour gets in with an id of somebody else",
      "wrong    folders.rename: a neighbour gets in with an id of somebody else",
      "wrong    folders.rename: a neighbour changes what is not theirs, in folders.get",
    ]) {
      assert(said.split("\n").includes(line), `${line} is not in\n${said}`);
    }

    assert.equal(code, 1);
  });
};

try {
  assert.deepEqual(run("check"), {
    code: 0,
    said: "8 operations, and nothing breaks.\n",
  });

  for (const { kind, file, from, to, code, says } of KINDS) {
    await bend(file, from, to, async () => {
      await addImports(file);

      // What is old would fail as well, and hide whether the break does.
      assert.equal(run("generate").code, 0, kind);

      const checked = run("check");

      assert.match(checked.said, says, kind);
      assert.equal(checked.code, code, `${kind}: ${checked.said}`);
    });
    run("generate");
  }

  await rm(contract("contract/widget/get.ts"));
  assert.match(run("check").said, /^old {5}src\/api\/api\.ts$/m);
  run("generate");

  const gone = run("check");

  assert.match(
    gone.said,
    /^breaks {2}widget\.get {2}is gone, and an old app still asks for it$/m,
  );
  assert.equal(gone.code, 1);
  await cp(
    path.join(example, "src/contract/widget/get.ts"),
    contract("contract/widget/get.ts"),
  );
  run("generate");

  await breakLater();
  await watchChanges();
  await tryIt();

  console.log(
    `${KINDS.length + 1} kinds of changes are told apart by the built command, \`accord dev\` follows a change, and \`accord attack\` finds a hole over real HTTP.`,
  );
} finally {
  await rm(folder, { recursive: true });
}
