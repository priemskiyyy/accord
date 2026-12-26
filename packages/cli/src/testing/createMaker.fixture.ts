import { z } from "zod";

type Random = (most: number) => number;

/** A schema that knows values of its own, and how somebody would change it. */
export type Made = {
  schema: z.ZodType;
  /** The same without the rules that are functions, as nobody can make up a value for them. */
  plain: z.ZodType;
  /** Whether it takes nearly everything, as it fills in what is missing. In front of another kind of thing, it would leave nothing for that one. */
  isOpen: boolean;
  /** Whether there is one of several kinds somewhere in it. */
  isUnion: boolean;
  /** A value that it takes. */
  pick: () => unknown;
  /** The same thing after a small change. */
  bend: (depth: number) => Made;
};

/** `filled` has a default, and `caught` takes everything. */
type Way = "needed" | "optional" | "filled" | "caught";

type Field = { made: Made; way: Way };

type Part = "schema" | "plain";

type Simple = Pick<Made, "schema" | "pick" | "bend">;

const toMade = (one: Simple): Made => ({
  ...one,
  plain: one.schema,
  isOpen: false,
  isUnion: false,
});

const WAYS: Way[] = [
  "needed",
  "needed",
  "needed",
  "optional",
  "filled",
  "caught",
];

type Bounds = { least: number | null; most: number | null };

/** A lock has the text of a function and not what it knows from outside. So each number has a function of its own. */
const RULES = [
  (text: string) => text.length !== 0,
  (text: string) => text.length !== 1,
  (text: string) => text.length !== 2,
];

const COLORS = ["a", "b", "cc", "ddd"];

const UUIDS = [
  "0b9e8d4c-6a53-4f7b-9d5e-1a2b3c4d5e6f",
  "7c1a5d2e-3b4f-4c6d-8e9f-a0b1c2d3e4f5",
];

/** Makes schemas of any kind, and values for them, without a look into the schema. */
export const createMaker = (random: Random) => {
  const is = (one: number) => random(one) === 0;

  const createBounds = (least: number, wide: number): Bounds => {
    const from = least + random(4);

    return {
      least: is(2) ? null : from,
      most: is(2) ? null : from + random(wide),
    };
  };

  const between = (least: number, most: number) =>
    least + random(Math.max(1, most - least + 1));

  const createText = ({ least, most }: Bounds): Made => {
    let schema = z.string();

    if (least !== null) {
      schema = schema.min(least);
    }

    if (most !== null) {
      schema = schema.max(most);
    }

    return toMade({
      schema,
      pick: () => {
        const low = least ?? 0;

        const own = COLORS.filter(
          ({ length }) => length >= low && length <= (most ?? 9),
        );

        if (own.length > 0 && is(2)) {
          return own[random(own.length)];
        }

        return "x".repeat(between(low, most ?? low + 5));
      },
      bend: () => createText(createBounds(0, 4)),
    });
  };

  /** Texts with a rule that only the same rule is known to follow. */
  const createRuled = (): Made => {
    if (is(2)) {
      return toMade({
        schema: z.uuid(),
        pick: () => UUIDS[random(2)],
        bend: () => createText(createBounds(0, 4)),
      });
    }

    return toMade({
      schema: z.string().regex(/^[A-Z]\d+$/i),
      pick: () => `${is(2) ? "b" : "B"}${random(1000)}`,
      bend: createRuled,
    });
  };

  /** Texts that somebody cuts, or holds against a rule that is a function. */
  const createChecked = (): Made => {
    if (is(2)) {
      const least = 1 + random(2);

      return toMade({
        schema: z.string().trim().min(least),
        pick: () => `${is(2) ? " " : ""}${"x".repeat(least + random(3))} `,
        bend: () => createText(createBounds(0, 4)),
      });
    }

    const length = random(RULES.length);
    const rule = RULES[length];

    if (rule === undefined) {
      throw new Error("There is no such rule.");
    }

    return {
      schema: z.string().refine(rule),
      plain: z.string(),
      isOpen: false,
      isUnion: false,
      pick: () => "x".repeat(length + 1 + random(3)),
      bend: () => createText(createBounds(0, 4)),
    };
  };

  const pickWay = () => WAYS[random(WAYS.length)] ?? "needed";

  /** What the field is with its way, where `fill` is a value that somebody has written down for it. */
  const createField = ({ made, way }: Field, part: Part) => {
    const schema = made[part];

    const ways: { [Each in Way]: () => z.ZodType } = {
      needed: () => schema,
      optional: () => schema.optional(),
      filled: () => schema.default(made.schema.parse(made.pick())),
      caught: () => schema.catch(made.schema.parse(made.pick())),
    };

    return ways[way]();
  };

  const createNumber = (
    { least, most }: Bounds,
    { isWhole }: { isWhole: boolean },
  ): Made => {
    let schema = isWhole ? z.int() : z.number();

    const isOutside =
      is(4) && least !== null && (most ?? least + 9) > least + 1;

    if (least !== null && isOutside) {
      schema = schema.gt(least);
    }

    if (least !== null && !isOutside) {
      schema = schema.min(least);
    }

    if (most !== null) {
      schema = schema.max(most);
    }

    return toMade({
      schema,
      pick: () => {
        const low = (least ?? (most ?? 0) - 6) + (isOutside ? 1 : 0);
        const value = between(low, most ?? low + 12);

        if (isWhole || value + 0.5 > (most ?? value + 1) || is(2)) {
          return value;
        }

        return value + 0.5;
      },
      bend: () =>
        createNumber(createBounds(-3, 5), {
          isWhole: is(3) ? !isWhole : isWhole,
        }),
    });
  };

  const createSteps = (): Made => {
    const step = [0.1, 2, 3, 6][random(4)] ?? 2;

    return toMade({
      schema: z.number().multipleOf(step),
      pick: () => step * random(5),
      bend: createSteps,
    });
  };

  const createValue = (value: string | number | boolean | null) =>
    toMade({
      schema: z.literal(value),
      pick: () => value,
      bend: () => createColors(),
    });

  const createColors = (): Made => {
    const values = COLORS.slice(0, 1 + random(4));

    return toMade({
      schema: z.enum(values),
      pick: () => values[random(values.length)],
      bend: () => {
        if (is(3)) {
          return createText(createBounds(0, 4));
        }

        return createColors();
      },
    });
  };

  const createBoolean = () =>
    toMade({
      schema: z.boolean(),
      pick: () => is(2),
      bend: () => createValue(is(2)),
    });

  const createList = (item: Made, { least, most }: Bounds): Made => {
    const build = (part: Part) =>
      z
        .array(item[part])
        .min(least ?? 0)
        .max(most ?? 1000);

    return {
      schema: build("schema"),
      plain: build("plain"),
      isOpen: false,
      isUnion: item.isUnion,
      pick: () => {
        const length = between(least ?? 0, most ?? (least ?? 0) + 3);

        return Array.from({ length }, item.pick);
      },
      bend: (depth) => {
        if (is(3)) {
          return createList(item, createBounds(0, 3));
        }

        return createList(item.bend(depth - 1), { least, most });
      },
    };
  };

  const createTuple = (first: Made, second: Made): Made => ({
    schema: z.tuple([first.schema, second.schema]),
    plain: z.tuple([first.plain, second.plain]),
    isOpen: false,
    isUnion: first.isUnion || second.isUnion,
    pick: () => [first.pick(), second.pick()],
    bend: (depth) => {
      if (is(4)) {
        return createList(first, { least: 2, most: null });
      }

      return createTuple(first.bend(depth - 1), second);
    },
  });

  const createRecord = (item: Made): Made => ({
    schema: z.record(z.string(), item.schema),
    plain: z.record(z.string(), item.plain),
    isOpen: false,
    isUnion: item.isUnion,
    pick: () =>
      Object.fromEntries(
        COLORS.slice(0, random(4)).map((name) => [name, item.pick()]),
      ),
    bend: (depth) => {
      if (is(3)) {
        return createObject(
          { a: { made: item.bend(depth - 1), way: pickWay() } },
          "dropped",
        );
      }

      return createRecord(item.bend(depth - 1));
    },
  });

  const createEither = (options: [Made, ...Made[]]): Made => ({
    schema: z.union(options.map(({ schema }) => schema)),
    plain: z.union(options.map(({ plain }) => plain)),
    isOpen: false,
    isUnion: true,
    pick: () => (options[random(options.length)] ?? options[0]).pick(),
    bend: (depth) => {
      if (is(2)) {
        return createEither([...options, makeClosed(1)]);
      }

      return options[0].bend(depth - 1);
    },
  });

  const createObject = (
    fields: { [name: string]: Field },
    others: "dropped" | "refused",
  ): Made => {
    const build = (part: Part) => {
      const shape = Object.fromEntries(
        Object.entries(fields).map(([name, field]) => [
          name,
          createField(field, part),
        ]),
      );

      if (others === "refused") {
        return z.strictObject(shape);
      }

      return z.object(shape);
    };

    return {
      schema: build("schema"),
      plain: build("plain"),
      isOpen: Object.values(fields).every(({ way }) => way !== "needed"),
      isUnion: Object.values(fields).some(({ made }) => made.isUnion),
      pick: () =>
        Object.fromEntries(
          Object.entries(fields).flatMap(([name, { made, way }]) => {
            if (way !== "needed" && is(2)) {
              return [];
            }

            return [[name, made.pick()]];
          }),
        ),
      bend: (depth) => {
        const names = Object.keys(fields);
        const name = names[random(Math.max(1, names.length))];
        const field = fields[name ?? ""];

        if (name === undefined || field === undefined || is(4)) {
          const added = { made: make(1), way: pickWay() };

          return createObject({ ...fields, d: added }, others);
        }

        if (is(6)) {
          return createObject(fields, is(2) ? "refused" : "dropped");
        }

        const { [name]: _, ...rest } = fields;

        if (is(4)) {
          return createObject(rest, others);
        }

        const next = is(3)
          ? { made: field.made, way: pickWay() }
          : { made: field.made.bend(depth - 1), way: field.way };

        return createObject({ ...fields, [name]: next }, others);
      },
    };
  };

  const createShallow: (() => Made)[] = [
    () => createText(createBounds(0, 4)),
    () => createText(createBounds(0, 4)),
    () => createNumber(createBounds(-3, 5), { isWhole: false }),
    () => createNumber(createBounds(-3, 5), { isWhole: true }),
    createBoolean,
    createColors,
    () => createValue(null),
    createRuled,
    createChecked,
    createSteps,
  ];

  const createDeep = (depth: number): (() => Made)[] => [
    ...createShallow,
    () => createList(make(depth - 1), createBounds(0, 3)),
    () => createTuple(make(depth - 1), make(depth - 1)),
    () => createRecord(make(depth - 1)),
    () => createEither([makeClosed(depth - 1), makeClosed(depth - 1)]),
    ...Array.from(
      { length: 4 },
      () => () =>
        createObject(
          Object.fromEntries(
            ["a", "b", "c"]
              .slice(0, random(4))
              .map((name) => [name, { made: make(depth - 1), way: pickWay() }]),
          ),
          is(5) ? "refused" : "dropped",
        ),
    ),
  ];

  const make = (depth: number): Made => {
    const all = depth === 0 ? createShallow : createDeep(depth);
    const one = all[random(all.length)] ?? createBoolean;

    return one();
  };

  /** One that leaves something for those that come after it. */
  const makeClosed = (depth: number) => {
    const made = make(depth);

    if (made.isOpen) {
      return createBoolean();
    }

    return made;
  };

  return make;
};
