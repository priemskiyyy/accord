/** How the generated files find the contract. */
export type Plan = {
  /** The contract folder as the generated folder sees it: `"../contract"`. */
  contract: string;
  /** What an import ends with: `""` for a bundler, `".js"` or `".ts"` for others. */
  ending: "" | ".js" | ".ts";
  /** Whether the app uses React. */
  hasHooks: boolean;
  /** The name of the API in `openapi.json`. */
  title: string;
};
