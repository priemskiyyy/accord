import { readFile } from "node:fs/promises";

const isMissing = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === "ENOENT";

/** What is in a file, or `null` when there is none. Git may have written it with the line ends of Windows. */
export const readText = async (file: string) => {
  try {
    const text = await readFile(file, "utf8");

    return text.replaceAll("\r\n", "\n");
  } catch (error) {
    if (isMissing(error)) {
      return null;
    }

    throw error;
  }
};
