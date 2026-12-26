import { findFile } from "./resolve.mjs";

// Runs a fence that is a test, as it is written.
export default {
  plugins: [
    {
      name: "accord-snippet",
      enforce: "pre",
      resolveId: (specifier) => findFile(specifier) ?? null,
    },
  ],
  test: { include: ["**/*.test.{ts,tsx}"] },
};
