/**
 * The refusals that the app answers in one place, and no screen has to think of.
 *
 * @example
 * ```ts
 * declare module "@priemskiyyy/accord/client" {
 *   interface Register {
 *     refused: "signedOut" | "outdated";
 *   }
 * }
 * ```
 */
export interface Register {}

export { createClient } from "src/client/createClient";
export { createRefs } from "src/client/createRefs";
export type { AllGuards } from "src/client/types/AllGuards";
export type { Checked } from "src/client/types/Checked";
export type { Client } from "src/client/types/Client";
export type { ClientCache } from "src/client/types/ClientCache";
export type { ClientGuards } from "src/client/types/ClientGuards";
export type { ClientOptions } from "src/client/types/ClientOptions";
export type { Ending } from "src/client/types/Ending";
export type { Invalid } from "src/client/types/Invalid";
export type { Ref } from "src/client/types/Ref";
export type { RefusalOf } from "src/client/types/RefusalOf";
export type { RefsOf } from "src/client/types/RefsOf";
export type { Refused } from "src/client/types/Refused";
export type { RefusedAnswers } from "src/client/types/RefusedAnswers";
export type { Said } from "src/client/types/Said";
export type { Stopped } from "src/client/types/Stopped";
