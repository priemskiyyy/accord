/** What the command reads and writes, so that a test can stand in for the process. */
export type Io = {
  /** Where the `package.json` is. */
  folder: string;
  out: (text: string) => void;
  err: (text: string) => void;
  /** What the module at this path exports. */
  load: (file: string) => Promise<{ default?: unknown }>;
  /** Generates, and does it again after every change. It ends when nobody wants it any more. */
  watch: () => Promise<number>;
};
