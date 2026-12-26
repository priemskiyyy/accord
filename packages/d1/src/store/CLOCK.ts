/** The time of the database in milliseconds, so that all servers count the same. */
export const CLOCK = "cast(unixepoch('subsec') * 1000 as integer)";
