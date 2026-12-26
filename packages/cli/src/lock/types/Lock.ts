import type { Locked } from "src/lock/types/Locked";

/** What the apps that are out there know. It lies in the repository, and only `accord release` moves it. */
export type Lock = {
  /** How this file is written. */
  format: 1;
  operations: { [path: string]: Locked };
};
