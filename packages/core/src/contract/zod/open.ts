import type { OpenSchema } from "src/contract/types/OpenSchema";
import { UNKNOWN } from "src/contract/zod/UNKNOWN";
import { z } from "zod";

/**
 * Values that may become more. An app that is older than one of them reads it as `unknown`, and does not break.
 *
 * @example
 * ```ts
 * const Mood = open(["calm", "brave"]);
 * // "calm" | "brave" | "unknown"
 * ```
 */
export function open<const Values extends [string, ...string[]]>(
  values: Values,
): OpenSchema<Values[number]>;

export function open(values: [string, ...string[]]): OpenSchema<string> {
  return z.union([z.enum(values), z.string().transform(UNKNOWN.read)]);
}
