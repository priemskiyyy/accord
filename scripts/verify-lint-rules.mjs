import assert from "node:assert/strict";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import js from "@eslint/js";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";

const eslint = new ESLint();

const inside = (area) => `packages/core/src/${area}/lint-probe.ts`;

const areas = [
  "contract",
  "guards",
  "server",
  "hono",
  "effect",
  "client",
  "tanstack",
  "react",
  "testing",
  "tools",
];

const core = inside("contract");
const store = "packages/postgres/src/lint-probe.ts";
const cli = "packages/cli/src/lint-probe.ts";
const fixture = "packages/core/src/lint-probe.fixture.ts";
const contract = "packages/core/src/lint-probe.contracts.ts";

const syntax = "no-restricted-syntax";

// Every rule of the shared configuration, linted once in a file that no override of the core touches.
const generic = [
  ["debugger;", "no-debugger"],
  ["export const value: any = 1;", "@typescript-eslint/no-explicit-any"],
  ["export const value = 1 as number;", syntax, "Narrow, annotate"],
  ["export const value = [1] as const;", syntax, "Narrow, annotate"],
  ["export const value = <number>1;", syntax, "Narrow, annotate"],
  ["export const value = document.body!;", syntax, "Return early"],
  ["export const value = useValue().inside.name;", syntax, "a hook apart"],
  ["export enum Value { Ready }", syntax, "discriminated union"],
  ["switch (1) { default: break; }", syntax, "exhaustive never"],
  ["void Promise.resolve();", syntax, "Handle the promise"],
  ["void Promise.resolve();", "@typescript-eslint/no-floating-promises"],
  ["export class Value { id!: string; }", syntax, "Give it a value"],
  ["let value!: string; console.log(value);", syntax, "Give it a value"],
  ["export let value = 0; value ||= 1;", syntax, "explicit assignment"],
  ["export let value = 0; value &&= 1;", syntax, "explicit assignment"],
  ["export let value; value ??= 1;", syntax, "explicit assignment"],
  ["export type Value = { readonly id: string };", syntax, "frozen values"],
  ["export type Value = { readonly [key: string]: string };", syntax, "frozen"],
  ["export class Value { readonly id = 1; }", syntax, "private owner"],
  [
    "export class Value { constructor(readonly id: string) {} }",
    syntax,
    "private owner",
  ],
  [
    "export abstract class Value { abstract readonly id: string; }",
    syntax,
    "private owner",
  ],
  ["export class Value { readonly accessor id = 1; }", syntax, "private owner"],
  ['export type Value = { readonly [K in "a"]: string };', syntax, "mapped"],
  ['export type Value = { +readonly [K in "a"]: string };', syntax, "mapped"],
  ["export type Value = readonly string[];", syntax, "ordinary array"],
  ["export type Value = ReadonlyArray<string>;", syntax, "ordinary types"],
  ["export type Value = Readonly<{ id: 1 }>;", syntax, "ordinary types"],
  ["export type Value = ReadonlyMap<1, 1>;", syntax, "ordinary types"],
  ["export type Value = ReadonlySet<1>;", syntax, "ordinary types"],
  ["export * from 'src/index';", syntax, "public exports"],
  ["export type Value = { objectId: string };", syntax, "Group identifiers"],
  ["export type Value = { createdAt: number };", syntax, "Group identifiers"],
  ["export type Value = { timeoutMs: number };", syntax, "Group identifiers"],
  ['export type Value = { "objectId": string };', syntax, "Group identifiers"],
  ['export class Value { objectId = ""; }', syntax, "Group identifiers"],
  ["export const run = () => {}; run() && run();", syntax, "explicit if"],
  [
    "export function value(flag: boolean) { return flag ? 1 : 2; }",
    syntax,
    "Return early from an if",
  ],
  [
    "export const value = (flag: boolean) => flag ? 1 : 2;",
    syntax,
    "Use a block",
  ],
  ["import { value } from './value';", syntax, "src/ or public package"],
  ["export const value = import('./value');", syntax, "dynamic imports"],
  ["export type Value = import('./value').Value;", syntax, "imported types"],
  ["export { value } from './value';", syntax, "entry points"],
  ["export const value = [1].filter(Boolean).map(String);", syntax, "flatMap"],
  ["export const value = [1].map(String).filter(Boolean);", syntax, "flatMap"],
  [
    "// eslint-disable-next-line no-restricted-syntax\nexport const value = 1 as number;",
    syntax,
    "Narrow, annotate",
  ],
  [
    "export interface Value { id: string }",
    "@typescript-eslint/consistent-type-definitions",
  ],
  ["Promise.resolve(1);", "@typescript-eslint/no-floating-promises"],
  [
    "export const value = () => { [1].forEach(async () => {}); };",
    "@typescript-eslint/no-misused-promises",
  ],
  [
    "declare const input: any; export const value = input;",
    "@typescript-eslint/no-unsafe-assignment",
  ],
  [
    "declare const input: any; export const value = Math.abs(input);",
    "@typescript-eslint/no-unsafe-argument",
  ],
  [
    "declare const input: any; export const value = input();",
    "@typescript-eslint/no-unsafe-call",
  ],
  [
    "declare const input: any; export const value = input.property;",
    "@typescript-eslint/no-unsafe-member-access",
  ],
  [
    "declare const input: any; export const value = () => input;",
    "@typescript-eslint/no-unsafe-return",
  ],
  ["if (true) console.log(1);", "curly"],
  [
    "export function value(flag: boolean) { if (flag) { return 1; } else { return 2; } }",
    "no-else-return",
  ],
  [
    "export function value(flag: boolean) { if (flag) { return 1; } else if (!flag) { return 2; } }",
    "no-else-return",
  ],
  // One pair of neighbours for each entry of the rule.
  ...[
    "console.log(1);\nconst value = 1;\n\nconsole.log(value);",
    "const value = 1;\nconsole.log(value);",
    "let value = 1;\nconsole.log(value);",
    "const value = {\n  id: 1,\n};\nconst other = 2;\n\nconsole.log(value, other);",
    "console.log(1);\nif (true) {\n  console.log(2);\n}",
    "if (true) {\n  console.log(1);\n}\nconsole.log(2);",
    "export const value = () => {\n  console.log(1);\n  return 2;\n};",
  ].map((code) => [code, "padding-line-between-statements"]),
];

// What each override adds, in the files it governs.
const overrides = [
  ...[
    [
      "contract",
      "import { hono } from 'hono';\nexport const value = hono;",
      "The contract depends on Zod",
    ],
    [
      "contract",
      "import { serve } from 'src/server/serve';\nexport const value = serve;",
      "The contract depends on Zod",
    ],
    [
      "contract",
      "export const value = import('node:fs');",
      "The contract depends on Zod",
    ],
    [
      "contract",
      "export type Value = import('react').ReactNode;",
      "The contract depends on Zod",
    ],
    [
      "guards",
      "import { serve } from 'src/server/serve';\nexport const value = serve;",
      "The guards depend on",
    ],
    [
      "server",
      "import { z } from 'zod';\nexport const value = z;",
      "The server depends on",
    ],
    [
      "server",
      "import { value } from 'src/client/value';\nexport const other = value;",
      "The server depends on",
    ],
    [
      "hono",
      "import { value } from 'src/client/value';\nexport const other = value;",
      "This entry depends on Hono",
    ],
    [
      "effect",
      "import { hono } from 'hono';\nexport const value = hono;",
      "This entry depends on Effect",
    ],
    [
      "client",
      "import { serve } from 'src/server/serve';\nexport const value = serve;",
      "never on the server",
    ],
    [
      "client",
      "import type { Gives } from 'src/server';\nexport type Value = Gives;",
      "never on the server",
    ],
    [
      "tanstack",
      "import { QueryClient } from '@tanstack/react-query';\nexport const value = QueryClient;",
      "TanStack Query is handed in",
    ],
    [
      "react",
      "import { serve } from 'src/server/serve';\nexport const value = serve;",
      "The hooks depend on",
    ],
    [
      "testing",
      "import { test } from 'vitest';\nexport const value = test;",
      "The tools for tests depend on",
    ],
    [
      "tools",
      "import { serve } from 'src/server/serve';\nexport const value = serve;",
      "The tools depend on",
    ],
  ].map(([area, code, text]) => [inside(area), code, syntax, text]),
  [
    store,
    "import postgres from 'postgres';\nexport const value = postgres;",
    syntax,
    "A store depends on",
  ],
  [
    cli,
    "import { Hono } from 'hono';\nexport const value = Hono;",
    syntax,
    "The command depends on",
  ],
  [
    cli,
    "import { serve } from '@priemskiyyy/accord/server';\nexport const value = serve;",
    syntax,
    "The command depends on",
  ],
  [
    cli,
    "export const value = import('hono');",
    syntax,
    "The command depends on",
  ],
  [
    cli,
    "import { attack } from '@priemskiyyy/accord/testing';\nexport const value = attack;",
    syntax,
    "The command depends on",
  ],
  [
    cli,
    "import type { Serve } from '@priemskiyyy/accord/server';\nexport type Value = Serve;",
    syntax,
    "The command depends on",
  ],
  [fixture, "export { value } from 'src/value';", syntax, "entry points"],
  [core, "const value = 1;\n\nexport { value };", syntax, "entry points"],
  [core, "export default 1;", syntax, "entry points"],
  [
    core,
    "// @ts-expect-error a reason that nobody needs\nexport const value: string = 1;",
    "@typescript-eslint/ban-ts-comment",
  ],
  [
    core,
    "export type One = 1;\nexport const two = 2;",
    syntax,
    "One export per file",
  ],
  [
    core,
    "export declare function one(): 1;\nexport const two = 2;",
    syntax,
    "One export per file",
  ],
  // Each override replaces the shared selectors, so it must carry them.
  ...[...areas.map(inside), store, cli].flatMap((file) => [
    [file, "export const value = 1 as number;", syntax, "Narrow, annotate"],
    [file, "export { value } from 'src/value';", syntax, "entry points"],
    [
      file,
      "export const one = 1;\nexport const two = 2;",
      syntax,
      "One export per file",
    ],
  ]),
  [contract, "export const value = 1 as number;", syntax, "Narrow, annotate"],
  [
    contract,
    "// @ts-expect-error\nexport const value: string = 1;",
    "@typescript-eslint/ban-ts-comment",
  ],
];

const accepted = [
  [
    cli,
    "import type { Trial } from '@priemskiyyy/accord/testing';\nimport { z } from 'zod';\n\nexport const value = (trial: Trial) => [trial, z.string()];\n",
  ],
  [fixture, "export const value: unknown = 1;"],
  [fixture, "export const value = (input: unknown) => typeof input;"],
  [fixture, "export type Value = () => void;"],
  [fixture, "export const value = async (): Promise<void> => {};"],
  [
    fixture,
    "import { z } from 'zod';\n\nexport const one = z.string();\nexport const two = z.number();\n",
  ],
  [
    core,
    "import { z } from 'zod';\nimport { value } from 'src/contract/value';\n\nexport const other = (): unknown => [z, value];\n",
  ],
  [
    core,
    "export function value(input: 1): 1;\nexport function value(input: 2): 2;\n\nexport function value(input: number) {\n  return input;\n}\n",
  ],
  [
    core,
    "export type Value<Type> = { -readonly [Key in keyof Type]: Type[Key] };",
  ],
  [
    core,
    "export const value = (present: boolean) => {\n  if (present) {\n    return 1;\n  }\n\n  return 0;\n};\n",
  ],
  [
    inside("server"),
    "import type { Gives } from 'src/server';\nimport type { Guard } from 'src/contract/types/Guard';\n\nexport type Value = [Gives, Guard];\n",
  ],
  [
    inside("hono"),
    "import { Hono } from 'hono';\nimport type { Serve } from 'src/server/types/Serve';\n\nexport const value = (serve: Serve) => [serve, new Hono()];\n",
  ],
  [
    inside("effect"),
    "import { Effect } from 'effect';\n\nexport const value = Effect.succeed(1);\n",
  ],
  [
    inside("react"),
    "import { useQuery } from '@tanstack/react-query';\nimport { use } from 'react';\n\nexport const value = [use, useQuery];\n",
  ],
  [
    store,
    "import type { Store } from '@priemskiyyy/accord/server';\n\nexport type Value = Store<string>;\n",
  ],
  [
    cli,
    "import path from 'node:path';\nimport type { Tree } from '@priemskiyyy/accord';\nimport { list } from '@priemskiyyy/accord/tools';\n\nexport const value = (tree: Tree) => [list(tree), path];\n",
  ],
  [
    cli,
    "export const value = async (file: string): Promise<unknown> => import(file);\n",
  ],
  ["packages/core/src/index.ts", "export { value } from 'src/value';"],
  ["packages/core/src/testing.ts", "export { value } from 'src/value';"],
  [
    "packages/core/src/server.ts",
    "export interface Gives {}\n\nexport { value } from 'src/value';",
  ],
];

const lint = async (file, code) => {
  const [result] = await eslint.lintText(code, { filePath: file });

  assert.equal(
    result.messages.some((message) => message.fatal),
    false,
    `${file}: parser failure in ${code}`,
  );

  return result.messages;
};

const files = [...areas.map(inside), store, cli, fixture, contract];
const created = [];
const noticed = new Set();
let verified = 0;

// The rules that somebody chose here, and each message of the restrictions. The two presets have one probe each.
const readChosen = async (file) => {
  const { rules } = await eslint.calculateConfigForFile(file);

  const presets = new Set(
    [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      tseslint.configs.eslintRecommended,
    ].flatMap((preset) => Object.keys(preset.rules ?? {})),
  );

  return Object.entries(rules).flatMap(([ruleId, [severity, ...options]]) => {
    if (severity === 0 || (presets.has(ruleId) && ruleId !== syntax)) {
      return [];
    }

    if (ruleId !== syntax) {
      return [ruleId];
    }

    return options.map(({ message }) => `${syntax}: ${message}`);
  });
};

try {
  for (const file of files) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "export {};\n", { flag: "wx" });
    created.push(file);
  }

  for (const [file, code, ruleId, text = ""] of [
    ...generic.map((probe) => [fixture, ...probe]),
    ...overrides,
  ]) {
    const messages = await lint(file, code);

    for (const message of messages) {
      noticed.add(message.ruleId);
      noticed.add(`${message.ruleId}: ${message.message}`);
    }

    assert.ok(
      messages.some(
        (message) =>
          message.ruleId === ruleId && message.message.includes(text),
      ),
      `${file}: ${ruleId} ${text} did not reject ${code}`,
    );
    verified += 1;
  }

  for (const [file, code] of accepted) {
    const messages = await lint(file, code);

    assert.deepEqual(
      messages.map((message) => `${message.ruleId}: ${message.message}`),
      [],
      `${file}: lint rejected the allowed construct ${code}`,
    );
    verified += 1;
  }

  const chosen = new Set((await Promise.all(files.map(readChosen))).flat());

  assert.deepEqual(
    [...chosen].filter((rule) => !noticed.has(rule)),
    [],
    "a rule without a probe",
  );

  console.log(`Verified ${verified} lint probes.`);
} finally {
  for (const file of created) {
    await unlink(file);
  }
}
