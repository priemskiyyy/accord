import { toName } from "src/contract/toName";
import type { Source } from "src/contract/types/Source";
import { createApiFile } from "src/generate/createApiFile";
import { createDocs } from "src/generate/createDocs";
import { createHookFile } from "src/generate/createHookFile";
import { createOpenApi } from "src/generate/createOpenApi";
import type { Plan } from "src/generate/types/Plan";

const createHooks = (sources: Source[], plan: Plan): [string, string][] => {
  if (!plan.hasHooks) {
    return [];
  }

  return sources.map((source) => [
    `hooks/use${toName(source.path)}.ts`,
    createHookFile(source, plan),
  ]);
};

/** Every generated file with its text. */
export const generate = (sources: Source[], plan: Plan) =>
  new Map([
    ["api.ts", createApiFile(sources, plan)],
    ...createHooks(sources, plan),
    ["openapi.json", createOpenApi(sources, plan.title)],
    ["API.md", createDocs(sources, plan.title)],
  ]);
