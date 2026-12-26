import { Context } from "effect";
import type { Given } from "src/effect/types/Given";

/** The service that holds what a guard of this name gives. Effect knows a service by its name. */
export const toService = <Name extends string, Gives>(name: Name) =>
  Context.Service<Given<Name>, Gives>(`accord/given/${name}`);
