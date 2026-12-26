import { toName } from "src/contract/toName";
import { toVariable } from "src/contract/toVariable";
import type { Source } from "src/contract/types/Source";
import { createImport } from "src/generate/createImport";
import { MARK } from "src/generate/MARK";
import type { Plan } from "src/generate/types/Plan";

const WIDE = 80;

/** Writes a function as Prettier would, so that nobody formats it again. */
const writeHook = (name: string, input: string, call: string) => {
  const line = `export const ${name} = (${input}) => ${call};`;

  if (line.length <= WIDE) {
    return line;
  }

  const wrapped = `export const ${name} = (${input}) =>`;

  if (wrapped.length <= WIDE) {
    return `${wrapped}\n  ${call};`;
  }

  return `export const ${name} = (\n  ${input},\n) => ${call};`;
};

const writeRef = (variable: string, path: string) => {
  const line = `export const ${variable} = { path: "${path}", operation };`;

  if (line.length <= WIDE) {
    return line;
  }

  return `export const ${variable} = {\n  path: "${path}",\n  operation,\n};`;
};

const findUse = ({ kind, isPaged }: Source["operation"]) => {
  if (kind === "request") {
    return { hook: "useSend", type: null };
  }

  if (isPaged) {
    return { hook: "usePages", type: "AskPagesOf" };
  }

  return { hook: "useOne", type: "AskOf" };
};

/** Whether there is nothing to ask for, so that nobody has to write `{}`. A long list has a cursor, and that one is never missing. */
const isEmpty = ({ input, isPaged }: Source["operation"]) =>
  input.safeParse(isPaged ? { cursor: null } : {}).success;

/** One hook and what it stands for. Each operation has a file of its own, so an app loads only what it uses. */
export const createHookFile = (
  { file, path, operation }: Source,
  { contract, ending }: Plan,
) => {
  const variable = toVariable(path);
  const name = `use${toName(path)}`;
  const { hook, type } = findUse(operation);

  // A hook file lies one folder deeper.
  const source = createImport("operation", file, {
    contract: `../${contract}`,
    ending,
  });

  const head = [
    `// ${MARK} from ${file}. Do not edit.`,
    `import { ${hook} } from "@priemskiyyy/accord/react";`,
    ...(type === null
      ? []
      : [`import type { ${type} } from "@priemskiyyy/accord/react";`]),
    source,
    "",
    writeRef(variable, path),
    "",
  ];

  if (type === null) {
    return [...head, writeHook(name, "", `${hook}(${variable})`), ""].join(
      "\n",
    );
  }

  const input = `input: ${type}<typeof operation> | null${isEmpty(operation) ? " = {}" : ""}`;

  return [
    ...head,
    writeHook(name, input, `${hook}(${variable}, input)`),
    "",
  ].join("\n");
};
