type Holder = { code?: unknown; errno?: unknown; cause?: unknown };

/** The codes in an error, wherever a client keeps the one of PostgreSQL: Bun in `errno`, Drizzle in the `cause`. */
export const readCodes = (error: unknown): string[] => {
  if (typeof error !== "object" || error === null) {
    return [];
  }

  const holder: Holder = error;
  const { code, errno, cause } = holder;

  return [
    ...[code, errno].filter((one) => typeof one === "string"),
    ...readCodes(cause),
  ];
};
