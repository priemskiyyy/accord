/** What leaves the server: always a `status`, and never more than the contract says. */
export type Answer = {
  http: number;
  body: { status: string; [more: string]: unknown };
};
