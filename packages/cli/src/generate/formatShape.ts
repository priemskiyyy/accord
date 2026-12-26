import { matchShape } from "@priemskiyyy/accord/tools";
import type { Shape } from "@priemskiyyy/accord/tools";

type Bound = { at: number; isIn: boolean } | null;

const describeRange = (least: number | null, most: number | null) => {
  if (least !== null && least === most) {
    return `${least}`;
  }

  if (least !== null && most !== null) {
    return `${least} to ${most}`;
  }

  if (least !== null) {
    return `from ${least}`;
  }

  if (most !== null) {
    return `up to ${most}`;
  }

  return null;
};

const add = (name: string, ...notes: (string | null)[]) => {
  const said = notes.filter((note) => note !== null);

  if (said.length === 0) {
    return name;
  }

  return `${name} (${said.join(", ")})`;
};

const describeRules = (rules: string[]) => {
  if (rules.length === 0) {
    return null;
  }

  const names = rules.flatMap((rule) => {
    if (rule.startsWith("format:")) {
      return [rule.slice("format:".length)];
    }

    return [];
  });

  if (names.length === rules.length) {
    return names.join(", ");
  }

  return "with a pattern";
};

const describeEnd = (word: string, bound: Bound) => {
  if (bound === null || bound.isIn) {
    return null;
  }

  return `${word} ${bound.at}`;
};

const toEnd = (bound: Bound) => {
  if (!bound?.isIn) {
    return null;
  }

  return bound.at;
};

/** A shape as somebody would say it who knows TypeScript. */
export const formatShape = (shape: Shape): string =>
  matchShape(shape, {
    anything: () => "anything",
    unclear: () => "something",
    checked: ({ shape: inner, checks }) =>
      add(
        formatShape(inner),
        checks.some((check) => check.startsWith("refused by "))
          ? "with a rule of its own"
          : null,
      ),
    value: ({ value }) => JSON.stringify(value),
    boolean: () => "boolean",
    text: ({ least, most, rules }) =>
      add(
        "string",
        describeRange(least === 0 ? null : least, most),
        describeRules(rules),
      ),
    number: ({ least, most, step }) =>
      add(
        step === 1 ? "whole number" : "number",
        describeRange(toEnd(least), toEnd(most)),
        describeEnd("above", least),
        describeEnd("below", most),
        step === null || step === 1 ? null : `in steps of ${step}`,
      ),
    list: ({ item, least, most }) =>
      add(
        `${item.kind === "either" ? `(${formatShape(item)})` : formatShape(item)}[]`,
        describeRange(least === 0 ? null : least, most),
      ),
    tuple: ({ items }) => `[${items.map(formatShape).join(", ")}]`,
    either: ({ shapes }) => {
      if (shapes.length === 0) {
        return "nothing";
      }

      return shapes.map(formatShape).join(" | ");
    },
    object: ({ fields, others }) => {
      const all = Object.entries(fields).map(
        ([name, field]) =>
          `${name}${field.isNeeded ? "" : "?"}: ${formatShape(field.shape)}`,
      );

      if (typeof others === "object") {
        all.push(`[name]: ${formatShape(others)}`);
      }

      if (all.length === 0) {
        return "{}";
      }

      return `{ ${all.join(", ")} }`;
    },
  });
