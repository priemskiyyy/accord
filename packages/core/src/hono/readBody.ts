/** Reads a body, and no more of it than was allowed, whatever the request says about its own size. */
export const readBody = async (
  request: Request,
  most: number,
): Promise<{ text: string } | { problem: "too_big" | "not_json" }> => {
  if (request.body === null) {
    return { text: "" };
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let size = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        return { text: text + decoder.decode() };
      }

      size += value.byteLength;

      if (size > most) {
        await reader.cancel();

        return { problem: "too_big" };
      }

      text += decoder.decode(value, { stream: true });
    }
  } catch {
    // Bytes that are no text, or a sender who went away in the middle.
    return { problem: "not_json" };
  }
};
