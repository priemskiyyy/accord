import type { Answer } from "src/contract/types/Answer";
import type { Asked } from "src/contract/types/Asked";
import { parseJson } from "src/contract/utils/parseJson";
import { toFields } from "src/testing/mock/toFields";

const read = (text: unknown) => {
  const parsed = parseJson(typeof text === "string" ? text : "null");

  if (parsed.isRead) {
    return parsed.value;
  }

  return null;
};

/** The operation that an address ends with, wherever the API is said to be. `/folders/notes/list` ends with `notes.list` as well, so the longest one is meant. */
const findPath = (paths: string[], pathname: string) => {
  const [longest] = paths
    .filter((one) => pathname.endsWith(`/${one.replaceAll(".", "/")}`))
    .sort((one, other) => other.length - one.length);

  return longest ?? "";
};

/** The mock as a network. */
export const createFetch =
  (paths: string[], ask: (path: string, asked: Asked) => Promise<Answer>) =>
  async (url: string, { headers: given, body }: RequestInit) => {
    const path = findPath(paths, new URL(url).pathname);

    const headers = new Headers(given);

    const answer = await ask(path, {
      headers,
      body: read(body),
      sent: toFields(read(headers.get("accord"))),
    });

    return Response.json(answer.body, { status: answer.http });
  };
