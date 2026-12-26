import { isObject } from "src/drizzle/isObject";

/** What lies deep inside of something that nobody has given a type. */
export const readPath = (value: unknown, path: string[]): unknown =>
  path.reduce((one: unknown, name) => {
    if (!isObject(one)) {
      return undefined;
    }

    const next: unknown = Reflect.get(one, name);

    return next;
  }, value);
