import type { Gives } from "src/server";
import type { Nothing } from "src/server/types/internal/Nothing";

/** What a guard gives to those after it and to the work, as `interface Gives` says. */
export type GivesOf<Name> = Name extends keyof Gives ? Gives[Name] : Nothing;
