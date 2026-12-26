import { MARK } from "src/generate/MARK";

/** The mark stands in the first lines. Further down, somebody may only speak of it. */
const HEAD = 400;

/** Whether we have written this text, and may write over it. */
export const isGenerated = (text: string) => text.slice(0, HEAD).includes(MARK);
