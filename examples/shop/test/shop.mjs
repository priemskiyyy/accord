// Opens the built app in Chromium, against the real server over real HTTP, and uses it as somebody would.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build, preview } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const WEB = 4601;
const API = 4600;

/** Starts the server as its own process, so that it can be stopped in the middle. */
const startServer = async () => {
  const child = spawn(
    process.execPath,
    ["--import", path.join(root, "test/register.mjs"), "src/server/main.ts"],
    {
      cwd: root,
      env: { ...process.env, PORT: `${API}` },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );

  const [said] = await once(child.stdout, "data");

  assert.match(`${said}`, /The shop is open/);

  // Whatever ends this script, the server must not stay behind.
  process.on("exit", () => child.kill());

  return async () => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await once(child, "exit");
    }
  };
};

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => process.exit(1));
}

await build({ root, logLevel: "error" });

const web = await preview({
  root,
  preview: { port: WEB, strictPort: true, host: "localhost" },
});

let stopServer = await startServer();
const browser = await chromium.launch();

try {
  const page = await browser.newPage();
  const errors = [];

  page.on("pageerror", (error) => errors.push(error.message));

  const names = () =>
    page
      .getByRole("textbox", { name: /^Name of/ })
      .evaluateAll((all) => all.map((one) => one.value));

  await page.goto(`http://localhost:${WEB}`);
  await page.getByText("1 folders, 0 quotes").waitFor();

  // What was added is in the list, and in the widget, that knows of it only by `from`.
  await page.getByRole("textbox", { name: "New folder" }).fill("Second");
  await page.getByRole("button", { name: "Add" }).click();
  await page.getByText("2 folders, 0 quotes").waitFor();
  assert.deepEqual(await names(), ["First", "Second"]);

  // The contract refuses an empty name before anything is sent, and says which field it is.
  let sent = 0;

  page.on("request", () => {
    sent += 1;
  });
  await page.getByRole("textbox", { name: "New folder" }).fill(" ");
  await page.getByRole("button", { name: "Add" }).click();
  await page.getByText("Please look at: name.").waitFor();
  assert.equal(sent, 0);

  // A new name is there at once, before the server has answered.
  let letGo = () => {};

  await page.route("**/api/folders/rename", async (route) => {
    await new Promise((resolve) => {
      letGo = resolve;
    });
    await route.continue();
  });

  const field = page.getByRole("textbox", { name: "Name of Second" });

  await field.fill("Renamed");
  await field.press("Enter");
  await page.getByRole("button", { name: "Open Renamed" }).waitFor();

  const answered = page.waitForResponse("**/api/folders/rename");

  letGo();
  await answered;
  await page.unrouteAll({ behavior: "wait" });

  // A long list comes in parts.
  await page.getByRole("button", { name: "Open Renamed" }).click();

  const quotes = page.getByRole("region", { name: "Quotes" });

  for (let count = 1; count <= 11; count += 1) {
    await quotes.getByRole("textbox").fill(`Quote ${count}`);
    await quotes.getByRole("button", { name: "Add" }).click();
    await page.getByText(`2 folders, ${count} quotes`).waitFor();
  }

  await quotes.getByRole("button", { name: "More" }).click();
  await quotes.getByText("Quote 11", { exact: true }).waitFor();
  assert.equal(await quotes.getByRole("listitem").count(), 11);

  // Somebody else sees nothing of it, not for a moment.
  await page.getByRole("combobox").selectOption("bob");
  await page.getByText("1 folders, 0 quotes").waitFor();
  assert.deepEqual(await names(), ["First"]);
  await page.getByRole("combobox").selectOption("ada");
  await page.getByText("2 folders, 11 quotes").waitFor();

  await page.getByRole("button", { name: "Delete Renamed" }).click();
  await page.getByText("1 folders, 0 quotes").waitFor();

  // Without a server the name goes back, and the app says why.
  await stopServer();
  await page.getByRole("textbox", { name: "Name of First" }).fill("Lost");
  await page.getByRole("textbox", { name: "Name of First" }).press("Enter");
  await page.getByText("There is no connection.").first().waitFor();
  assert.deepEqual(await names(), ["First"]);

  // The new server has forgotten nobody, as both sign up when it starts.
  stopServer = await startServer();
  await page.reload();
  await page.getByText("1 folders, 0 quotes").waitFor();
  assert.deepEqual(errors, []);
  await page.screenshot({
    path: path.join(root, "../../.artifacts/shop.png"),
  });
} finally {
  await browser.close();
  await web.close();
  await stopServer();
}

process.stdout.write("The shop works in a real browser.\n");
