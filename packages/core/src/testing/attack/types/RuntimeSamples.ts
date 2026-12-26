/** The examples as the code sees them. */
export type RuntimeSamples = {
  [name: string]: RuntimeSamples | ((me: unknown) => unknown);
};
