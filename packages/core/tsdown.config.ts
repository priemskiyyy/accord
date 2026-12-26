import { defineConfig } from "tsdown";

export default defineConfig({
  entry: [
    "src/index.ts",
    "src/guards.ts",
    "src/server.ts",
    "src/hono.ts",
    "src/effect.ts",
    "src/client.ts",
    "src/tanstack.ts",
    "src/react.ts",
    "src/testing.ts",
    "src/tools.ts",
  ],
  format: ["esm"],
  target: "es2022",
  platform: "neutral",
  dts: true,
  unbundle: true,
  clean: true,
  sourcemap: true,
});
