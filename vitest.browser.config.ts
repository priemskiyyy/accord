import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import base from "./vitest.config.ts";

const executablePath = process.env["PLAYWRIGHT_CHROMIUM_EXECUTABLE"];

// The tests of the client, the cache and the hooks once more, in a real Chromium. The shop needs nothing of Node, so the server runs there as well.
const { projects: _, ...shared } = base.test ?? {};

export default defineConfig({
  ...base,
  define: { "process.env": "{}" },
  test: {
    ...shared,
    include: ["packages/core/src/{client,tanstack,react}/**/*.test.{ts,tsx}"],
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      provider: playwright(
        executablePath === undefined
          ? {}
          : { launchOptions: { executablePath } },
      ),
      instances: [{ browser: "chromium" }],
    },
  },
});
