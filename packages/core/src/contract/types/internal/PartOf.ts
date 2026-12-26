/** Some fields of a value, as somebody writes them down in the code. */
export type PartOf<Value> = Value extends object
  ? { [Name in keyof Value]?: Literal<Value[Name]> }
  : Value;

/** A list that is written down never changes any more, and TypeScript does not take it for one that may. So a list is only its places here, and how many there are. */
type Literal<Value> = Value extends string | number | boolean | null | undefined
  ? Value
  : Value extends unknown[]
    ? { [Place in Exclude<keyof Value, Method>]: Literal<Value[Place]> }
    : Value extends object
      ? { [Name in keyof Value]: Literal<Value[Name]> }
      : Value;

type Method = Exclude<keyof unknown[], number | "length">;
