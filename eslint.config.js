import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

const restrictions = [
  [
    "MemberExpression > CallExpression.object[callee.name=/^use[A-Z]/]",
    "Take the result of a hook apart first, then read from it.",
  ],
  [
    "TSAsExpression",
    "Narrow, annotate, or use satisfies instead of asserting.",
  ],
  [
    "TSTypeAssertion",
    "Narrow, annotate, or use satisfies instead of asserting.",
  ],
  ["TSNonNullExpression", "Return early when the value is absent."],
  [
    "PropertyDefinition[definite=true], VariableDeclarator[definite=true]",
    "Give it a value, or say that it can be undefined.",
  ],
  ["TSEnumDeclaration", "Use a discriminated union or typed lookup."],
  ["SwitchStatement", "Use early returns and an exhaustive never check."],
  ["UnaryExpression[operator='void']", "Handle the promise explicitly."],
  [
    "AssignmentExpression[operator=/^(\\?\\?=|\\|\\|=|&&=)$/]",
    "Use explicit assignment.",
  ],
  [
    "TSPropertySignature[readonly=true]",
    "Publish frozen values without readonly syntax.",
  ],
  [
    "TSIndexSignature[readonly=true]",
    "Publish frozen values without readonly syntax.",
  ],
  [
    ":matches(PropertyDefinition, AccessorProperty, TSAbstractPropertyDefinition, TSParameterProperty)[readonly=true]",
    "Use a private owner for mutable state.",
  ],
  [
    "TSMappedType[readonly=true], TSMappedType[readonly='+']",
    "Do not use readonly mapped modifiers.",
  ],
  ["TSTypeOperator[operator='readonly']", "Use ordinary array types."],
  [
    "TSTypeReference[typeName.name=/^(Readonly|ReadonlyArray|ReadonlyMap|ReadonlySet|DeepReadonly)$/]",
    "Use ordinary types and freeze published snapshots.",
  ],
  ["ExportAllDeclaration", "List public exports explicitly."],
  [
    ":matches(TSPropertySignature, PropertyDefinition):matches([key.name=/^[a-z].*(Id|At|Ms)$/], [key.value=/^[a-z].*(Id|At|Ms)$/])",
    "Group identifiers, timestamps and durations in their domain object.",
  ],
  [
    "ExpressionStatement > LogicalExpression",
    "Use an explicit if with braces.",
  ],
  ["ReturnStatement > ConditionalExpression", "Return early from an if."],
  [
    "ArrowFunctionExpression > ConditionalExpression.body",
    "Use a block with early returns.",
  ],
  [
    "ImportDeclaration[source.value=/^[.]/]",
    "Use src/ or public package imports.",
  ],
  [
    "ImportExpression[source.value=/^[.]/]",
    "Use src/ or public package imports for dynamic imports.",
  ],
  [
    "TSImportType[source.value=/^[.]/]",
    "Use src/ or public package imports for imported types.",
  ],
  [
    "CallExpression[callee.property.name='map'][callee.object.callee.property.name='filter'], CallExpression[callee.property.name='filter'][callee.object.callee.property.name='map']",
    "Use one flatMap with early returns.",
  ],
  [
    "ExportNamedDeclaration[source.value=/^[.]/]",
    "Use src/ imports at entry points.",
  ],
].map(([selector, message]) => ({ selector, message }));

const reexport = {
  selector:
    "ExportNamedDeclaration[source], ExportSpecifier, ExportDefaultDeclaration",
  message:
    "Export where it is declared, by name. Re-export only at public entry points.",
};

// The overloads of one function and its body are one export.
const oneExport = {
  selector:
    "Program > ExportNamedDeclaration[declaration.type!='TSDeclareFunction'] ~ ExportNamedDeclaration, Program > ExportNamedDeclaration[declaration.type='TSDeclareFunction'] ~ ExportNamedDeclaration[declaration.type!=/^(TSDeclareFunction|FunctionDeclaration)$/]",
  message: "One export per file, in a file with its name.",
};

const foreign = (
  allowed,
  message,
  nodes = ["ImportDeclaration", "ImportExpression", "TSImportType"],
) => ({
  selector: nodes
    .map((node) => `${node}[source.value!=/${allowed}/]`)
    .join(", "),
  message,
});

// Each entry of the core is a file, and what it is made of lies in the folder with its name. `contract` is behind `index`.
const entries = [
  "packages/*/src/index.ts",
  "packages/core/src/{guards,server,hono,effect,client,tanstack,react,testing,tools}.ts",
  "packages/postgres/src/{pg,drizzle,kysely}.ts",
];

// What never ships: it may use the packages that a real app uses.
const unshipped = [
  "**/*.test.{ts,tsx}",
  "**/*.contracts.{ts,tsx}",
  "**/*.fixture.{ts,tsx}",
];

// Who may know whom. An app loads `/client`, so nothing of the server may come along with it, and the contract knows nobody.
const areas = {
  contract: {
    allowed: "^(src\\u002Fcontract\\u002F|zod$)",
    message: "The contract depends on Zod, and on nothing else.",
  },
  guards: {
    allowed:
      "^(src\\u002F(contract|guards)\\u002F|zod$|@priemskiyyy\\u002Fnoon$)",
    message: "The guards depend on the contract.",
  },
  server: {
    allowed:
      "^(src\\u002F(contract|guards|server)(\\u002F|$)|@priemskiyyy\\u002Fnoon$)",
    message: "The server depends on the contract and on the guards.",
  },
  hono: {
    allowed: "^(src\\u002F(contract|server|hono)(\\u002F|$)|hono$|hono\\u002F)",
    message: "This entry depends on Hono and on the server.",
  },
  effect: {
    allowed:
      "^(src\\u002F(contract|guards|server|effect)(\\u002F|$)|effect$|@priemskiyyy\\u002Fnoon$)",
    message: "This entry depends on Effect and on the server.",
  },
  client: {
    allowed:
      "^(src\\u002F(contract|guards|client)(\\u002F|$)|@priemskiyyy\\u002Fnoon$)",
    message:
      "The client depends on the contract and the guards, and never on the server.",
  },
  tanstack: {
    allowed: "^src\\u002F(contract|client|tanstack)(\\u002F|$)",
    message: "The cache depends on the client. TanStack Query is handed in.",
  },
  react: {
    allowed:
      "^(src\\u002F(contract|client|tanstack|react)(\\u002F|$)|react$|@tanstack\\u002Freact-query$)",
    message: "The hooks depend on React, TanStack Query and the client.",
  },
  testing: {
    allowed:
      "^(src\\u002F(contract|guards|server|client|testing)(\\u002F|$)|@priemskiyyy\\u002Fnoon$)",
    message:
      "The tools for tests depend on the contract, the server and the client.",
  },
  tools: {
    allowed: "^(src\\u002F(contract|tools)\\u002F|zod$)",
    message: "The tools depend on the contract.",
  },
};

const restrict = (files, dependencies) => ({
  files,
  ignores: [...entries, ...unshipped],
  rules: {
    "no-restricted-syntax": [
      "error",
      ...restrictions,
      reexport,
      oneExport,
      dependencies,
    ],
  },
});

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/generated/**",
      "coverage/**",
      ".artifacts/**",
      "docs/.vitepress/cache/**",
      "scripts/consumer/**",
      "scripts/snippets/**",
    ],
  },
  { linterOptions: { noInlineConfig: true } },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["scripts/**/*.mjs", "examples/*/test/*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
        URL: "readonly",
        Buffer: "readonly",
        fetch: "readonly",
        performance: "readonly",
        setTimeout: "readonly",
      },
    },
  },
  {
    files: ["**/*.{js,mjs,ts,tsx}"],
    rules: {
      curly: ["error", "all"],
      "no-else-return": ["error", { allowElseIf: false }],
      "padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "*", next: ["const", "let"] },
        { blankLine: "always", prev: ["const", "let"], next: "*" },
        {
          blankLine: "any",
          prev: ["singleline-const", "singleline-let"],
          next: ["singleline-const", "singleline-let"],
        },
        { blankLine: "always", prev: "*", next: "block-like" },
        { blankLine: "always", prev: "block-like", next: "*" },
        { blankLine: "always", prev: "*", next: "return" },
      ],
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      // tsc enforces it with noUnusedLocals and noUnusedParameters, which exempt underscore names.
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-floating-promises": [
        "error",
        { ignoreVoid: false },
      ],
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-argument": "error",
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-return": "error",
      "no-restricted-syntax": ["error", ...restrictions],
    },
  },
  {
    // Written by the command, for an app that imports as its bundler does.
    files: ["examples/*/src/api/**/*.ts"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    // It stands beside the one that it changes.
    files: ["vitest.browser.config.ts"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    files: ["packages/**/src/**/*.{ts,tsx}"],
    ignores: entries,
    rules: { "no-restricted-syntax": ["error", ...restrictions, reexport] },
  },
  {
    files: ["packages/**/src/**/*.{ts,tsx}"],
    ignores: [...entries, ...unshipped],
    rules: {
      // Whoever has to silence the compiler in what ships would ship the mistake.
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true },
      ],
    },
  },
  ...Object.entries(areas).map(([name, { allowed, message }]) =>
    restrict(
      [`packages/core/src/${name}/**/*.{ts,tsx}`],
      foreign(allowed, message),
    ),
  ),
  restrict(
    ["packages/{postgres,d1}/src/**/*.ts"],
    foreign(
      "^(src\\u002F|@priemskiyyy\\u002Faccord\\u002F(server|guards|tools)$)",
      "A store depends on the server of Accord.",
    ),
  ),
  restrict(
    ["packages/postgres/src/{drizzle/*,types/DrizzleDatabase}.ts"],
    foreign("^(src\\u002F|drizzle-orm$)", "This entry depends on Drizzle."),
  ),
  restrict(
    ["packages/postgres/src/kysely/*.ts"],
    foreign("^(src\\u002F|kysely$)", "This entry depends on Kysely."),
  ),
  restrict(
    ["packages/cli/src/**/*.ts"],
    foreign(
      "^(src\\u002F|node:|zod$|@priemskiyyy\\u002Faccord(\\u002Ftools)?$)",
      "The command depends on Node, on Zod and on the contract.",
      // It loads the files that somebody names, so an import without a fixed source is its work.
      [
        // It runs the trial that somebody wrote, so it knows what one looks like, and brings none along.
        "ImportDeclaration:not([importKind='type'][source.value='@priemskiyyy\u002Faccord\u002Ftesting'])",
        "ImportExpression[source.type='Literal']",
        "TSImportType",
      ],
    ),
  ),
  {
    // Nothing that the client gives back is ever rejected, so a handler of React may be one of its promises.
    files: ["examples/*/src/**/*.tsx"],
    rules: {
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],
    },
  },
  {
    // An app adds to these two with `declare module`, and only an interface that is declared in the entry itself can be added to.
    files: [
      "packages/core/src/{server,client}.ts",
      "**/{gives,registered}.fixture.ts",
      "examples/*/src/{server/gives,app/registered}.ts",
    ],
    rules: {
      "@typescript-eslint/consistent-type-definitions": "off",
      "@typescript-eslint/no-empty-object-type": "off",
    },
  },
  {
    // Contracts are wrong on purpose and never run. scripts/verify-contracts.mjs reads what TypeScript says about them.
    files: ["**/*.contracts.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-unused-expressions": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/consistent-type-definitions": "off",
    },
  },
);
