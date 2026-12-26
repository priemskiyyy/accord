/** The same value after it went over the network. `undefined` is no JSON, and arrives as nothing. */
export function travel<Value>(value: Value): Value;

export function travel(value: unknown): unknown {
  if (value === undefined) {
    return null;
  }

  const arrived: unknown = JSON.parse(JSON.stringify(value));

  return arrived;
}
