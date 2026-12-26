/** What every guard is told, as the code sees it. */
export type RuntimeTold = {
  options: unknown;
  headers: Headers;
  sent: unknown;
  input: unknown;
  operation: string;
  body: unknown;
  signal: AbortSignal | undefined;
};
