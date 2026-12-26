import { readBody } from "src/client/readBody";
import { toHeader } from "src/client/toHeader";
import type { Serve } from "src/server/types/Serve";
import { cut } from "src/testing/attack/cut";

/** Node says only `fetch failed`, and why stands behind it. */
const readReason = (error: unknown) => {
  if (!(error instanceof Error)) {
    return cut(error);
  }

  if (!(error.cause instanceof Error)) {
    return error.message;
  }

  return `${error.message}, ${error.cause.message}`;
};

/**
 * A server that runs somewhere else, for `attack` and `stress`: on your machine behind its real HTTP, or in a preview.
 *
 * They write, change and delete as fast as they can. So give them a place that is there for that, and never the one that people use.
 *
 * @example
 * ```ts
 * create: async (force) => {
 *   // Nobody can tell it from here to refuse.
 *   if (force !== null) return null;
 *
 *   return { serve: remote("http://localhost:3000/api"), ada: await signUp(), bob: await signUp(), headersOf };
 * };
 * ```
 */
export const remote = (
  url: string,
  {
    fetch: send = (to, init) => fetch(to, init),
  }: {
    /** Without it, the `fetch` that is there. */
    fetch?: (url: string, init: RequestInit) => Promise<Response> | Response;
  } = {},
): Serve => {
  const root = url.replace(/\/+$/, "");

  return async (path, { headers: given, body, sent }) => {
    const headers = new Headers(given);

    headers.set("content-type", "application/json");
    headers.set("accord", toHeader(sent));

    try {
      const response = await send(`${root}/${path.replaceAll(".", "/")}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });

      const text = await response.text();

      return {
        http: response.status,
        body: readBody(text) ?? {
          status: "broken",
          code: `no JSON of an answer: ${cut(text)}`,
        },
      };
    } catch (error) {
      return {
        http: 503,
        body: { status: "broken", code: `no answer: ${readReason(error)}` },
      };
    }
  };
};
