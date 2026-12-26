import type { Operation } from "src/contract/types/Operation";

/** Operations in folders. A folder says which of them belong together, and so what a write changes. */
export type Tree = { [name: string]: Operation | Tree };
