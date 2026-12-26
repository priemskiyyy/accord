import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Rolldown } from "tsdown";
import config from "../vitest.config.ts";
import { workspace } from "./packages.mjs";

const ENTRY = "worker";

const app = path.join(workspace, "packages/d1/src/testing/worker.fixture.ts");

// Cloudflare wants the app as the default export of the file, and here everything is exported by its name.
const entry = {
  name: "worker-entry",
  resolveId: (specifier) => (specifier === ENTRY ? ENTRY : null),
  load: (id) =>
    id === ENTRY ? `export { worker as default } from "${app}";` : null,
};

/** The tests of D1 get the app of `worker.fixture.ts` in one file, as Cloudflare gets it. Its name is in WORKER. */
export const setup = async () => {
  const bundle = await Rolldown.rolldown({
    input: ENTRY,
    platform: "browser",
    // The same sources as in the tests.
    plugins: [entry, ...config.plugins],
    resolve: {
      alias: {
        "@priemskiyyy/d1": path.join(workspace, "tools/d1/src/index.ts"),
      },
    },
  });

  const folder = await mkdtemp(path.join(tmpdir(), "accord-worker-"));
  const file = path.join(folder, "worker.mjs");

  await bundle.write({ format: "esm", file });
  await bundle.close();
  process.env.WORKER = file;

  return async () => {
    delete process.env.WORKER;
    await rm(folder, { recursive: true });
  };
};
