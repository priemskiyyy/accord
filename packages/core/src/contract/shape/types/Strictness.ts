/** What to say where nobody can be sure. */
export type Strictness = {
  obeys: (text: string, rule: string) => boolean;
  isStep: (value: number, step: number) => boolean;
  /** What the checks make of a value, when the shape below them has said yes or no. */
  holds: (checks: string[], value: unknown, isInside: boolean) => boolean;
  /** Whether something unclear is allowed. */
  isUnclearFine: boolean;
};
