import { CIRCLE } from "@priemskiyyy/accord/tools";
import { findBreaks } from "src/lock/findBreaks";
import { formatValue } from "src/lock/formatValue";
import type { Break } from "src/lock/types/Break";
import type { Found } from "src/lock/types/Found";
import type { Lock } from "src/lock/types/Lock";
import type { Locked } from "src/lock/types/Locked";
import type { Sides } from "src/lock/types/Sides";

type Said = Omit<Found, "path">;

/** How to say it, when it is sure and when it is not. */
type Words = {
  is: (value: string, place: string) => string;
  mayBe: (value: string, place: string) => string;
};

const toPlace = ({ at }: Break) => {
  if (at === "") {
    return "it";
  }

  return `\`${at}\``;
};

/** As much of a rule as somebody wants to read in CI. The lock has all of it. */
const shorten = (rule: string) => {
  if (rule.length <= 160) {
    return rule;
  }

  return `${rule.slice(0, 160)}...`;
};

const sayWith =
  ({ is, mayBe }: Words) =>
  (one: Break): Said => {
    const place = toPlace(one);

    if (one.rule?.startsWith(CIRCLE)) {
      return {
        level: "look",
        what: `${place} holds itself and was changed. The two could not be compared`,
      };
    }

    if (one.rule !== null) {
      return {
        level: "look",
        what: `${place} has a rule now that nobody here can read: ${shorten(one.rule)}`,
      };
    }

    const value = formatValue(one.value);

    if (one.isSure) {
      return { level: "breaks", what: is(value, place) };
    }

    return {
      level: "look",
      what: `${mayBe(value, place)}. The two could not be compared`,
    };
  };

const sayAnswer = sayWith({
  is: (value, place) => `an old app hears ${value}, and cannot read ${place}`,
  mayBe: (value, place) =>
    `an old app may hear ${value}, and may not be able to read ${place}`,
});

const sayInput = (what: string) =>
  sayWith({
    is: (value, place) =>
      `an old app sends ${value}${what}, and ${place} is refused`,
    mayBe: (value, place) =>
      `an old app may send ${value}${what}, and ${place} may be refused`,
  });

const sayFailure = (code: string) =>
  sayWith({
    is: (value, place) =>
      `\`${code}\` says ${value}, and an old app cannot read ${place}`,
    mayBe: (value, place) =>
      `\`${code}\` may say ${value}, and an old app may not be able to read ${place}`,
  });

/** What the one sends, held against what the other reads. */
const findBetween = (from: Sides, to: Sides) => {
  if (JSON.stringify(from) === JSON.stringify(to)) {
    // Whatever it does, it has always done that.
    return [];
  }

  return findBreaks(from.sent ?? from.read, to.read);
};

const compareFails = (was: Locked, is: Locked): Said[] =>
  Object.entries(is.fails).flatMap(([code, data]): Said[] => {
    const before = was.fails[code];

    if (before === undefined) {
      return [
        {
          level: "look",
          what: `can fail with \`${code}\`, which an old app does not know. It hears \`stopped\``,
        },
      ];
    }

    if (before === null) {
      return [];
    }

    if (data === null) {
      return [
        {
          level: "breaks",
          what: `\`${code}\` comes without the data that an old app reads`,
        },
      ];
    }

    return findBetween(data, before).map(sayFailure(code));
  });

const compareSends = (was: Locked, is: Locked): Said[] =>
  Object.entries(is.sends).flatMap(([guard, shape]): Said[] => {
    const before = was.sends[guard];

    if (before === undefined) {
      return [
        {
          level: "breaks",
          what: `now needs \`${guard}\`, which an old app does not send`,
        },
      ];
    }

    return findBreaks(before, shape).map(sayInput(` for \`${guard}\``));
  });

const compareTwice = (was: Locked, is: Locked): Said[] => {
  if (!was.isSafeTwice || is.isSafeTwice) {
    return [];
  }

  return [
    {
      level: "breaks",
      what: "can no longer be sent twice, and an old app sends it again when an answer is lost",
    },
  ];
};

const compareOne = (was: Locked, is: Locked | undefined): Said[] => {
  if (is === undefined) {
    return [
      { level: "breaks", what: "is gone, and an old app still asks for it" },
    ];
  }

  if (was.kind !== is.kind) {
    return [
      { level: "breaks", what: `was a ${was.kind} and is a ${is.kind} now` },
    ];
  }

  return [
    ...findBetween(was.input, is.input).map(sayInput("")),
    ...findBetween(is.output, was.output).map(sayAnswer),
    ...compareSends(was, is),
    ...compareFails(was, is),
    ...compareTwice(was, is),
  ];
};

/** What an app that knows only the old contract would feel. */
export const compareLocks = (old: Lock, now: Lock): Found[] =>
  Object.entries(old.operations).flatMap(([path, was]) =>
    compareOne(was, now.operations[path]).map((said) => ({ path, ...said })),
  );
