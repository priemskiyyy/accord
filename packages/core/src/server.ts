/**
 * What each guard gives to those after it and to the work. The server says it, because an app has no use for the row of a database.
 *
 * @example
 * ```ts
 * declare module "@priemskiyyy/accord/server" {
 *   interface Gives {
 *     signedIn: { user: User };
 *     mine: { folder: FolderRow };
 *   }
 * }
 * ```
 */
export interface Gives {}

export { atLeast } from "src/server/atLeast";
export { inTime } from "src/server/inTime";
export { isDone } from "src/server/isDone";
export { keep } from "src/server/keep";
export { memory } from "src/server/memory";
export { readKept } from "src/server/readKept";
export { serve } from "src/server/serve";
export type { Answered } from "src/server/types/Answered";
export type { GivenTo } from "src/server/types/GivenTo";
export type { GivesOf } from "src/server/types/GivesOf";
export type { GuardInput } from "src/server/types/GuardInput";
export type { Guards } from "src/server/types/Guards";
export type { HalfOf } from "src/server/types/HalfOf";
export type { HandlerOf } from "src/server/types/HandlerOf";
export type { Keeper } from "src/server/types/Keeper";
export type { Kept } from "src/server/types/Kept";
export type { Next } from "src/server/types/Next";
export type { Report } from "src/server/types/Report";
export type { Saved } from "src/server/types/Saved";
export type { Serve } from "src/server/types/Serve";
export type { ServeOptions } from "src/server/types/ServeOptions";
export type { Store } from "src/server/types/Store";
export type { Work } from "src/server/types/Work";
