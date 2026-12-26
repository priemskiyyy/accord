/** What a browser has to hear before a page of another address may read the answer. */
export const createCors = (
  request: Request,
  origins: string[],
): { [header: string]: string } => {
  const origin = request.headers.get("origin");

  if (origin === null || !origins.includes(origin)) {
    return {};
  }

  return {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    vary: "origin",
  };
};
