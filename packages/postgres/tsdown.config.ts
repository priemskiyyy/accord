import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/pg.ts", "src/drizzle.ts", "src/kysely.ts"],
  format: ["esm"],
  target: "es2022",
  platform: "neutral",
  dts: true,
  unbundle: true,
  clean: true,
  sourcemap: true,
});
