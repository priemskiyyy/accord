# Packed siblings

[Faux](https://github.com/priemskiyyy/faux) is not on npm yet, and the mock of a whole API is tested with it. Until it is released, this folder holds it as `pnpm pack` writes it. Only the workspace uses these files, for its tests and examples: no package ships them, and none needs them.

```sh
node scripts/refresh-siblings.mjs ../faux
```

packs them again from a clean checkout of Faux, and writes below where they came from. Once it is on npm, replace the `file:` entries in the `package.json` of the workspace and of `examples/shop`, and delete this folder.

## Packed

From version 0.1.0, as it was on 2026-12-25.

| Package                 | File                       |
| ----------------------- | -------------------------- |
| `@priemskiyyy/faux`     | `priemskiyyy-faux.tgz`     |
| `@priemskiyyy/faux-zod` | `priemskiyyy-faux-zod.tgz` |
