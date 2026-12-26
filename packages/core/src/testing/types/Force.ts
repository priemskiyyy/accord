/** Tells one guard to refuse whatever comes, so that every refusal is seen once. */
export type Force = {
  guard: string;
  said: { status: string; [more: string]: unknown };
};
