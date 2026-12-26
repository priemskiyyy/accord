import { existsSync } from "node:fs";
import path from "node:path";

const { specifiers, directory, shop } = JSON.parse(
  process.env.ACCORD_SNIPPET ?? "{}",
);

/** `@/guards` is a fence of the same page, or else the file of the example. */
export const findFile = (specifier) => {
  if (!specifier.startsWith("@/")) {
    return specifiers[specifier];
  }

  return [directory, shop]
    .map((root) => path.join(root, "src", `${specifier.slice(2)}.ts`))
    .find((file) => existsSync(file));
};
