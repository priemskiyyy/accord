import type { Plan } from "src/generate/types/Plan";

/** `import name from "../contract/folders/rename";` */
export const createImport = (
  name: string,
  file: string,
  { contract, ending }: Pick<Plan, "contract" | "ending">,
) => `import ${name} from "${contract}/${file.replace(/\.ts$/, ending)}";`;
