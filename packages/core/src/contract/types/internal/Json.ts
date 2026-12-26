/** What arrives as it was sent. A date, a Map, a bigint or a file does not. */
export type Json =
  | string
  | number
  | boolean
  | null
  | undefined
  | Json[]
  | { [name: string]: Json };
