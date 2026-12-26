import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vitest/config";

const packages = fileURLToPath(new URL("packages", import.meta.url));

/** `@priemskiyyy/accord/server` is `packages/core/src/server.ts`, and `@priemskiyyy/accord-d1` is `packages/d1/src/index.ts`. */
const findEntry = (specifier: string) => {
  const [, name, entry = "index"] =
    /^@priemskiy{3}\/accord(?:-(\w+))?(?:\/(\w+))?$/.exec(specifier) ?? [];

  if (!specifier.startsWith("@priemskiyyy/accord")) {
    return null;
  }

  return path.join(packages, name ?? "core", `src/${entry}.ts`);
};

// Tests run on the sources, so that nobody tests a build of yesterday. `src/contract/list` belongs to the package whose `/src/` folder holds the importer.
const sources: Plugin = {
  name: "accord-package-sources",
  enforce: "pre",
  resolveId(specifier, importer) {
    const boundary = importer?.lastIndexOf("/src/") ?? -1;

    if (!specifier.startsWith("src/") || boundary < 0) {
      return findEntry(specifier);
    }

    const file = `${importer?.slice(0, boundary)}/${specifier}`;

    return [`${file}.ts`, `${file}.tsx`].find((one) => existsSync(one)) ?? null;
  },
};

const readSource = (file: string) =>
  fileURLToPath(new URL(file, import.meta.url));

export default defineConfig({
  plugins: [sources],
  // The tests of one package see the sources of the others, not what was built last.
  resolve: {
    alias: [
      {
        find: /^@priemskiy{3}\/accord\/(\w+)$/,
        replacement: readSource("./packages/core/src/$1.ts"),
      },
      {
        find: /^@priemskiy{3}\/accord$/,
        replacement: readSource("./packages/core/src/index.ts"),
      },
      {
        find: /^@priemskiy{3}\/d1$/,
        replacement: readSource("./tools/d1/src/index.ts"),
      },
    ],
  },
  test: {
    globals: false,
    allowOnly: false,
    restoreMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: "core",
          include: ["packages/{core,cli}/src/**/*.test.{ts,tsx}"],
        },
      },
      {
        // The oldest Hono that `peerDependencies` allows.
        extends: true,
        resolve: { alias: [{ find: /^hono$/, replacement: "hono-4" }] },
        test: {
          name: "hono-4",
          include: ["packages/core/src/hono/hono.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "d1",
          include: ["packages/d1/src/**/*.test.ts"],
          globalSetup: "./scripts/vitest-workerd.mjs",
        },
      },
      {
        extends: true,
        test: {
          name: "postgres",
          include: ["packages/postgres/src/**/*.test.ts"],
          globalSetup: "./scripts/vitest-postgres.mjs",
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["packages/*/src/**/*.{ts,tsx}"],
      exclude: [
        "**/*.fixture.{ts,tsx}",
        "**/*.contracts.{ts,tsx}",
        "**/types/**",
      ],
      reporter: ["text", "json-summary"],
      thresholds: {
        lines: 100,
        statements: 100,
        functions: 100,
        branches: 100,
      },
    },
  },
});
