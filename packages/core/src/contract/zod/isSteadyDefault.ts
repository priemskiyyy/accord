/** A day, a moment, or an id that nobody has chosen. */
const MADE = /\d{4}-\d{2}-\d{2}|[\da-f]{8}-[\da-f]{4}-/i;

/** The first moment, as a number, that somebody could have made with a clock. */
const CLOCK = 1_000_000_000;

/** Whether the default of a schema is the same tomorrow. Zod does not say whether a function makes it, so a day or an id counts as made. */
export const isSteadyDefault = (def: { defaultValue: unknown }) => {
  const [first, second] = [def.defaultValue, def.defaultValue];

  if (typeof first === "number" && first >= CLOCK) {
    return false;
  }

  const text = JSON.stringify([first]);

  return text === JSON.stringify([second]) && !MADE.test(text);
};
