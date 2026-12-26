import { Hono } from "hono";
import { isFields } from "src/contract/utils/isFields";
import { parseJson } from "src/contract/utils/parseJson";
import { createCors } from "src/hono/createCors";
import { isAllowedOrigin } from "src/hono/isAllowedOrigin";
import { readBody } from "src/hono/readBody";
import { toOperation } from "src/hono/toOperation";
import type { Serve } from "src/server/types/Serve";

const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

/** An hour, after which a browser asks again whether it may. */
const LONG = "3600";

/**
 * Puts a server behind HTTP: `folders.rename` is `POST /folders/rename`.
 *
 * It takes JSON alone, reads no more of it than `most`, and answers a page of another address only when you named it.
 *
 * @example
 * ```ts
 * app.route("/api", hono(serve(api, { guards, work }), { origins: ["https://app.example.com"] }));
 * ```
 */
export const hono = (
  serve: Serve,
  {
    origins = [],
    most = 64 * 1024,
  }: {
    /** The pages of other addresses that may ask with a cookie. An app has no address, and your own is always allowed. */
    origins?: string[];
    /** The most bytes that an input can have. */
    most?: number;
  } = {},
) =>
  new Hono()
    .options("/:path{.+}", ({ req }) => {
      const cors = createCors(req.raw, origins);

      if (cors["access-control-allow-origin"] === undefined) {
        return new Response(null, { status: 403 });
      }

      return new Response(null, {
        status: 204,
        headers: {
          ...cors,
          "access-control-allow-methods": "POST",
          "access-control-allow-headers":
            req.header("access-control-request-headers") ??
            "content-type, accord",
          "access-control-max-age": LONG,
        },
      });
    })
    .post("/:path{.+}", async ({ req }) => {
      const say = (status: number, body: object) =>
        new Response(JSON.stringify(body), {
          status,
          headers: { ...HEADERS, ...createCors(req.raw, origins) },
        });

      const refuse = (status: number, field: string, problem: string) =>
        say(status, { status: "invalid", fields: { [field]: problem } });

      if (!isAllowedOrigin(req.raw, origins)) {
        return say(403, { status: "stopped", why: "origin" });
      }

      // A form can be sent by any page without asking, and JSON cannot.
      if (!/^application\/json\b/i.test(req.header("content-type") ?? "")) {
        return refuse(415, "input", "not_json");
      }

      const read = await readBody(req.raw, most);

      if ("problem" in read) {
        return refuse(
          read.problem === "too_big" ? 413 : 400,
          "input",
          read.problem,
        );
      }

      const body = parseJson(read.text);

      if (!body.isRead) {
        return refuse(400, "input", "not_json");
      }

      const sent = parseJson(req.header("accord") ?? "{}");

      if (!sent.isRead || !isFields(sent.value)) {
        return refuse(400, "accord", "not_json");
      }

      const { http, body: answer } = await serve(
        toOperation(req.raw, req.param("path")),
        {
          headers: req.raw.headers,
          body: body.value,
          sent: sent.value,
          signal: req.raw.signal,
        },
      );

      return say(http, answer);
    });
