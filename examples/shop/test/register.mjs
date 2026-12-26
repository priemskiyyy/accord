import { registerHooks } from "node:module";

// Node knows nothing of `@/`, and of files without an ending.
const root = new URL("../src/", import.meta.url);

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier.startsWith("@/")) {
      return next(new URL(`${specifier.slice(2)}.ts`, root).href, context);
    }

    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      return next(`${specifier}.ts`, context);
    }

    return next(specifier, context);
  },
});
