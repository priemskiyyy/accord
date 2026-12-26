import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { findFile } from "./resolve.mjs";

// Lets Node run a fence as it is written.
registerHooks({
  resolve: (specifier, context, next) => {
    const file = findFile(specifier);

    // The files that the command writes name each other without an ending, as a bundler reads them.
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      return next(`${specifier}.ts`, context);
    }

    if (file === undefined) {
      return next(specifier, context);
    }

    return next(pathToFileURL(file).href, context);
  },
});
