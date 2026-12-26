/** Something that is wrong on purpose, and that the types would refuse. */
export function pretend<T>(value: unknown): T;

export function pretend(value: unknown) {
  return value;
}
