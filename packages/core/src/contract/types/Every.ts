import type { Kind } from "src/contract/types/Kind";

/** Every operation of a tree, as one union. Looking them up by their path is what made TypeScript give up. */
export type Every<T> = T extends { kind: Kind }
  ? T
  : { [Name in keyof T]: Every<T[Name]> }[keyof T];
