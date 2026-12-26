/** A field that may be left out when there is nothing to say in it. */
export type Needed<Name extends string, Value> =
  Record<never, never> extends Value
    ? { [Each in Name]?: Value }
    : { [Each in Name]: Value };
