/** What the answer does not have cannot be shown soon. TypeScript lets a field with a wrong name through where it has worked out the type by itself. */
export type CheckedSoon<Soon, Value> = {
  [Name in Exclude<KeyOf<Soon>, KeyOf<Value>>]?: never;
};

/** The fields of every kind that something may be, and not only those that all of them have. */
type KeyOf<One> = One extends unknown ? keyof One : never;
