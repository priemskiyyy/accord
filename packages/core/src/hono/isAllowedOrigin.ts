/** A browser says which page asks. An app and another server say nothing. */
export const isAllowedOrigin = (request: Request, origins: string[]) => {
  const origin = request.headers.get("origin");

  return (
    origin === null ||
    origin === new URL(request.url).origin ||
    origins.includes(origin) ||
    // Behind a proxy, a server often hears `http://` where the page has `https://`. A page cannot write this header.
    request.headers.get("sec-fetch-site") === "same-origin"
  );
};
