import type { Answer } from "src/contract/types/Answer";
import type { Asked } from "src/contract/types/Asked";

/** Answers one request. It never throws, and knows nothing of HTTP. */
export type Serve = (operation: string, asked: Asked) => Promise<Answer>;
