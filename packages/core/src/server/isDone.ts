import type { Answer } from "src/contract/types/Answer";

/** Whether the work did what it was asked. Only then is it saved. */
export const isDone = ({ http }: Answer) => http === 200;
