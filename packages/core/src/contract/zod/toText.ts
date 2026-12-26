/** The text of a function, however somebody has broken its lines. */
export const toText = (run: string) => run.replaceAll(/\s+/g, " ");
