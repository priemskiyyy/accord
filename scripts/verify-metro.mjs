import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { workspace } from "./packages.mjs";

// Bundles the phone app with Metro, as an app of yours is, and lets Hermes compile it. Nothing runs: this says that every file is found and that the engine of a phone can read it. How the app behaves is in its test, `pnpm test:phone`.

const app = path.join(workspace, "examples/expo");
const output = path.join(workspace, ".artifacts/metro");

// What a server needs has no place on a phone.
const ONLY_FOR_SERVERS =
  /\/node_modules\/(?:hono|effect|postgres|pg|@hono)\/|\/examples\/shop\/src\/server\//;

rmSync(output, { recursive: true, force: true });

const bundle = async (platform) => {
  const directory = path.join(output, platform);

  await promisify(execFile)(
    process.execPath,
    [
      path.join(app, "node_modules/expo/bin/cli"),
      "export",
      "--platform",
      platform,
      "--output-dir",
      directory,
      "--source-maps",
    ],
    {
      cwd: app,
      env: {
        ...process.env,
        CI: "1",
        EXPO_NO_TELEMETRY: "1",
        EXPO_OFFLINE: "1",
      },
    },
  );

  const { fileMetadata } = JSON.parse(
    readFileSync(path.join(directory, "metadata.json"), "utf8"),
  );

  const file = path.join(directory, fileMetadata[platform].bundle);

  assert(file.endsWith(".hbc"), `Hermes did not compile ${file}`);

  const { sources } = JSON.parse(readFileSync(`${file}.map`, "utf8"));

  return { platform, sources };
};

for (const { platform, sources } of await Promise.all(
  ["ios", "android"].map(bundle),
)) {
  assert(
    sources.some((source) => source.includes("packages/core/dist/")),
    `Accord is not in the bundle for ${platform}`,
  );
  assert.deepEqual(
    sources.filter((source) => ONLY_FOR_SERVERS.test(source)),
    [],
    `The bundle for ${platform} holds what only a server needs`,
  );
}

console.log(
  "The phone app is bundled with Metro and compiled with Hermes, for iOS and for Android, and holds nothing of the server.",
);
