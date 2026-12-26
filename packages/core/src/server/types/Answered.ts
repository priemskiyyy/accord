declare const answered: unique symbol;

/** The answer of an operation. Only `next` makes one, so a guard that forgets to call it does not compile. */
export type Answered = { [answered]: true };
