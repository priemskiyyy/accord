import type { Holds } from "src/contract/types/Holds";

/** What a query brings along into the cache, as nobody there knows the contract. It may lie on a disk in between, so it is only JSON. */
export type Told = {
  /** The form of this note. A cache that an older app has written may have another one. */
  form: 1;
  who: string | null;
  path: string;
  from: string[];
  holds: Holds | null;
  isPaged: boolean;
};
