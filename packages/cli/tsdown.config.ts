import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/accord.ts"],
  format: ["esm"],
  target: "es2022",
  platform: "node",
  // The package is ESM by its type, so `bin` names a plain .js file.
  fixedExtension: false,
  dts: true,
  unbundle: true,
  clean: true,
  sourcemap: true,
});
