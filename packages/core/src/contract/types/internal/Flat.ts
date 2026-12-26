/** The same object, written out, so that a hover shows its fields. */
export type Flat<One> = { [Name in keyof One]: One[Name] };
