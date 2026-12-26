import type { RuntimeSaid } from "src/client/types/internal/RuntimeSaid";

/** Every answer that is not `ok`, on its way through TanStack Query, which knows only data and errors. */
export class Refusal extends Error {
  override name = "Refusal";
  said: RuntimeSaid;
  /** It says something about this moment and nothing about the thing: no network, no time, or too many questions. What was shown before is as good as it was. */
  isPassing: boolean;

  constructor(said: RuntimeSaid, { isPassing }: { isPassing: boolean }) {
    super(`The answer was "${said.status}".`);
    this.said = said;
    this.isPassing = isPassing;
  }
}
