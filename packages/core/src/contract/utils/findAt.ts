type Branch<Leaf> = { [name: string]: Leaf | Branch<Leaf> };

/** What lies at the end of a path, or `undefined` when there is something else or nothing. */
export const findAt = <Leaf>(
  place: Leaf | Branch<Leaf> | undefined,
  [name, ...rest]: string[],
  isLeaf: (one: Leaf | Branch<Leaf>) => one is Leaf,
): Leaf | undefined => {
  if (place === undefined) {
    return undefined;
  }

  if (isLeaf(place)) {
    if (name !== undefined) {
      return undefined;
    }

    return place;
  }

  if (name === undefined || !Object.hasOwn(place, name)) {
    return undefined;
  }

  return findAt(place[name], rest, isLeaf);
};
