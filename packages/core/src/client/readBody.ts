import { isFields } from "src/contract/utils/isFields";
import { parseJson } from "src/contract/utils/parseJson";

/** Nothing when it is not of Accord, such as the page of a proxy. */
export const readBody = (text: string) => {
  const read = parseJson(text);

  if (!read.isRead || !isFields(read.value)) {
    return null;
  }

  const { status } = read.value;

  if (typeof status !== "string") {
    return null;
  }

  return { ...read.value, status };
};
