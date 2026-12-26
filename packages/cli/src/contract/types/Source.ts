import type { Operation } from "@priemskiyyy/accord";

/** One file of the contract folder. */
export type Source = {
  /** `folders/rename.ts`, as it lies in the contract folder. */
  file: string;
  /** `folders.rename` */
  path: string;
  operation: Operation;
};
