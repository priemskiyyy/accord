/** Where everything is. Paths are seen from the folder of the `package.json`. */
export type Config = {
  /** The contract folder. */
  contract: string;
  /** Where the generated files go. */
  out: string;
  /** What the apps that are out there know. */
  lock: string;
  /** What `attack` and `stress` have to know. */
  trial: string;
  /** What an import ends with: `""` for a bundler, `".js"` or `".ts"` for others. */
  ending: "" | ".js" | ".ts";
  /** Whether to write hooks for React. */
  hooks: boolean;
  /** Short names for folders: `{ "@/": "src/" }`. */
  alias: { [start: string]: string };
  /** The name of the API in `openapi.json` and `API.md`. */
  title: string;
};
