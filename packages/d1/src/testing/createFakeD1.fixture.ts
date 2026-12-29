import { DatabaseSync } from "node:sqlite";
import type { D1 } from "src/types/D1";
import type { D1Statement } from "src/types/D1Statement";

type Mine = { text: string; values: unknown[] };

type Input = string | number | null;

const isInput = (value: unknown): value is Input =>
  value === null || typeof value === "string" || typeof value === "number";

const wait = () =>
  new Promise<void>((done) => {
    setTimeout(done, Math.random() * 2);
  });

/** Nobody writes down whether a number arrives as 3 or as 3.0, so it is one or the other. */
const bend = ({ text, values }: Mine) => {
  if (Math.random() < 0.5) {
    return text;
  }

  return text.replaceAll(/\?(\d+)/g, (place, number: string) => {
    if (typeof values[Number.parseInt(number, 10) - 1] === "number") {
      return `cast(${place} as real)`;
    }

    return place;
  });
};

const verify = ({ text, values }: Mine) => {
  if (/^\s*(?:begin|commit|rollback|savepoint)\b/i.test(text)) {
    throw new Error("To execute a transaction, please use the batch() API");
  }

  if (values.length > 100 || text.length > 100_000) {
    throw new Error("too many SQL variables, or a statement too long");
  }

  return values.map((value) => {
    if (!isInput(value)) {
      throw new Error(`Type '${typeof value}' not supported`);
    }

    if (typeof value === "string" && value.length > 2_000_000) {
      throw new Error("string or blob too big");
    }

    return value;
  });
};

/** Stands for D1: the same SQLite, no `begin`, a network in between, and the limits that Cloudflare writes down. `loses` says whether the answer is lost after the work was done. */
export const createFakeD1 = () => {
  const sqlite = new DatabaseSync(":memory:");
  const network = { loses: () => false };
  const statements = new WeakMap<D1Statement, Mine>();

  const run = (one: Mine) => {
    const values = verify(one);

    // By name, as the SQLite of Node 22.18 does not take `?1` for a place.
    const named = Object.fromEntries(
      values.map((value, index) => [`?${index + 1}`, value]),
    );

    return { results: sqlite.prepare(bend(one)).all(named) };
  };

  const send = async (all: Mine[]) => {
    await wait();
    sqlite.exec("begin");

    try {
      const answers = all.map(run);

      sqlite.exec("commit");
      await wait();

      if (network.loses()) {
        throw new Error("Network connection lost.");
      }

      return answers;
    } catch (error) {
      if (sqlite.isTransaction) {
        sqlite.exec("rollback");
      }

      throw new Error(
        `D1_ERROR: ${error instanceof Error ? error.message : ""}`,
        { cause: error },
      );
    }
  };

  const make = (mine: Mine): D1Statement => {
    const statement: D1Statement = {
      bind: (...values) => make({ text: mine.text, values }),
      all: async () => {
        const [answer = { results: [] }] = await send([mine]);

        return answer;
      },
    };

    statements.set(statement, mine);

    return statement;
  };

  const db: D1 = {
    prepare: (text) => make({ text, values: [] }),
    batch: (all) =>
      send(
        all.map((one) => {
          const mine = statements.get(one);

          if (mine === undefined) {
            throw new Error("This statement is not of this database.");
          }

          return mine;
        }),
      ),
  };

  return { db, sqlite, network };
};
