/** What a guard of this name has given, as a service. Only the guards of an operation provide it, so work that asks for more does not compile. */
export type Given<Name> = { given: Name };
