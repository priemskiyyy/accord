import { findThings } from "src/contract/utils/findThings";
import { isFields } from "src/contract/utils/isFields";
import { findHolding } from "src/tanstack/findHolding";
import { isSameKind } from "src/tanstack/isSameKind";
import { lay } from "src/tanstack/lay";
import { readHolding } from "src/tanstack/readHolding";
import type { CachedQuery } from "src/tanstack/types/CachedQuery";
import type { Holding } from "src/tanstack/types/internal/Holding";
import type { Write } from "src/tanstack/types/internal/Write";
import type { QueryClientLike } from "src/tanstack/types/QueryClientLike";

/** What is left of an earlier write that is still on its way, when a later one of the same thing has ended: the fields that the later one did not mean to change. */
const keepRest = (one: Write, later: Write | undefined): Write[] => {
  if (one.holds.as === "gone") {
    // The later one was only quicker. The thing is still about to go.
    return [one];
  }

  if (
    later?.holds.as !== "one" ||
    !isFields(later.value) ||
    !isFields(one.value)
  ) {
    return [];
  }

  const { holds, value } = one;
  const names = Object.keys(later.value).filter((name) => name !== holds.id);

  const rest = Object.fromEntries(
    Object.entries(value).filter(([name]) => !names.includes(name)),
  );

  return [{ ...one, value: rest }];
};

/** Whether two writes are about one and the same thing. */
const isAboutSame = (one: Write, other: Write) => {
  if (!isSameKind(one, other)) {
    return false;
  }

  const ids = findThings(one, one.value).map(({ id }) => id);

  return findThings(other, other.value).some(({ id }) => ids.includes(id));
};

/**
 * What is shown before the server has answered.
 *
 * Every query keeps what the server has said, and the writes that are still on their way lie over it. A write that fails is only taken away again. So nothing has to be turned back, whatever else has happened in the meantime.
 */
export const createOverlay = (client: QueryClientLike) => {
  const cache = client.getQueryCache();
  /** What the server has said, for each query that shows something else now. It goes away with the query, so that the next one with the same key begins anew. */
  const said = new WeakMap<CachedQuery, { data: unknown; shown: unknown }>();
  let writes: Write[] = [];

  let stop = () => {};

  const findBase = (query: CachedQuery) =>
    (said.get(query) ?? query.state).data;

  const show = ({ query, told }: Holding, base: unknown) => {
    const data = writes.reduce((shown, write) => {
      if (!isSameKind(write, told)) {
        return shown;
      }

      return lay(told, shown, write);
    }, base);

    if (data === base) {
      said.delete(query);

      if (data !== query.state.data) {
        query.setState({ data });
      }

      return;
    }

    said.set(query, { data: base, shown: data });
    // Nobody has confirmed it. An app that is closed now would find it on its disk, and has to ask again.
    query.setState({ data, isInvalidated: true });
  };

  /** A read that lands in the meantime brings what the server has said, and the writes lie over it as before. A read that is given up brings back what was there when it began, and they lie over that no more. */
  const listen = () =>
    cache.subscribe(({ query, action }) => {
      const holding = readHolding(query);

      if (action === undefined || holding === null) {
        // Without an action it is only a screen that was told, and what became of the data comes after it.
        return;
      }

      const known = said.get(query);

      if (action.type === "success") {
        show(holding, query.state.data);
      } else if (known !== undefined && known.shown !== query.state.data) {
        show(holding, known.data);
      }
    });

  return {
    add: (write: Write) => {
      if (writes.length === 0) {
        stop = listen();
      }

      writes = [...writes, write];

      for (const holding of findHolding(cache.getAll(), write)) {
        show(holding, findBase(holding.query));
      }
    },
    /** A write has ended. What the server has answered lies on the ground from now on, and whatever was said about the same thing before it is over as well. */
    settle: (
      write: Pick<Write, "order" | "who" | "holds">,
      answer: unknown,
    ) => {
      const settled = { ...write, value: answer };

      const early = writes.find(({ order }) => order === write.order);

      writes = writes.flatMap((one) => {
        if (one === early) {
          return [];
        }

        if (one.order > write.order || !isAboutSame(one, settled)) {
          return [one];
        }

        return keepRest(one, early);
      });

      for (const holding of findHolding(cache.getAll(), write)) {
        show(holding, lay(holding.told, findBase(holding.query), settled));
      }

      if (writes.length === 0) {
        stop();
      }
    },
  };
};
