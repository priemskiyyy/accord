import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createResolve } from "src/command/createResolve";
import { afterAll, beforeAll, expect, test } from "vitest";

let folder = "";

beforeAll(() => {
  folder = mkdtempSync(path.join(tmpdir(), "accord-resolve-"));
  mkdirSync(path.join(folder, "src/folders"), { recursive: true });

  for (const file of ["schemas.ts", "folders/index.ts", "plain.js"]) {
    writeFileSync(path.join(folder, "src", file), "");
  }
});

afterAll(() => {
  rmSync(folder, { recursive: true });
});

const find = (specifier: string, parentURL: string | undefined) => {
  const context = { conditions: [], importAttributes: {}, parentURL };

  // As Node does it: it knows one package and the files that are there under exactly this name, and throws for the rest.
  const { url } = createResolve(folder, { "@/": "src/" })(
    specifier,
    context,
    (wanted) => {
      if (wanted === "zod") {
        return { url: wanted };
      }

      if (wanted.startsWith(".") && parentURL?.startsWith("file:") === true) {
        const found = new URL(wanted, parentURL);

        if (statSync(found, { throwIfNoEntry: false })?.isFile() === true) {
          return { url: found.href };
        }
      }

      throw new Error(`Cannot find module '${wanted}'`);
    },
  );

  return url.replace(pathToFileURL(folder).href, "");
};

test.each([
  ["./schemas", "/src/schemas.ts"],
  ["./schemas.ts", "/src/schemas.ts"],
  ["./schemas.js", "/src/schemas.ts"],
  ["./plain.js", "/src/plain.js"],
  ["./folders", "/src/folders/index.ts"],
  ["../src/folders", "/src/folders/index.ts"],
  ["zod", "zod"],
  ["src/schemas", "/src/schemas.ts"],
  ["@/schemas", "/src/schemas.ts"],
  ["@/folders", "/src/folders/index.ts"],
  ["src/folders", "/src/folders/index.ts"],
])("%s is %s", (specifier, expected) => {
  const parent = pathToFileURL(path.join(folder, "src/contract.ts")).href;

  expect(find(specifier, parent)).toBe(expected);
});

test("what is nowhere is told by Node", () => {
  for (const [specifier, parent] of [
    ["~/schemas", undefined],
    ["./nowhere", pathToFileURL(path.join(folder, "src/contract.ts")).href],
    ["./schemas", "data:text/javascript,"],
  ]) {
    expect(() => find(`${specifier}`, parent)).toThrow(
      `Cannot find module '${specifier}'`,
    );
  }
});
