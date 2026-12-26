/**
 * What is left of a value after it was written as JSON and read again. For whatever has a method, such as a Date or a Map, this is something else.
 *
 * It goes through the fields one by one, because an `interface` is no `{ [name: string]: Json }` for TypeScript, although it is written in the same way.
 */
export type Written<Value> = Value extends
  string | number | boolean | null | undefined
  ? Value
  : Value extends bigint | symbol | ((...values: never[]) => unknown)
    ? never
    : Value extends object
      ? { [Name in keyof Value]: Written<Value[Name]> }
      : never;
