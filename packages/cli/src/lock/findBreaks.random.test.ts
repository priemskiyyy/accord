import { isDeepStrictEqual } from "node:util";
import { toShape } from "@priemskiyyy/accord/tools";
import { findBreaks } from "src/lock/findBreaks";
import type { Break } from "src/lock/types/Break";
import { createMaker } from "src/testing/createMaker.fixture";
import type { Made } from "src/testing/createMaker.fixture";
import { createRandom } from "src/testing/createRandom.fixture";
import { expect, test } from "vitest";

const CHANGES = Number.parseInt(process.env["CHANGES"] ?? "20000", 10);
const SEED = Number.parseInt(process.env["SEED"] ?? "1", 10);

/** What lies in a repository is JSON. */
const travel = (value: unknown) => {
  const back: unknown = JSON.parse(JSON.stringify(value));

  return back;
};

/** What an app sends that was given this value. */
const send = ({ schema }: Made, value: unknown) => {
  const { success, data } = schema.safeParse(travel(value));

  if (!success) {
    return { isSent: false, value: null };
  }

  return { isSent: true, value: travel(data) };
};

const isRefused = ({ schema }: Made, value: unknown) =>
  !schema.safeParse(value).success;

/** A value that the one sends and the other refuses, although nobody has said so. */
const findSilent = (from: Made, to: Made) =>
  Array.from({ length: 25 }, () => {
    const { isSent, value } = send(from, from.pick());

    if (!isSent) {
      throw new Error("The maker picks a value that it does not take itself.");
    }

    return value;
  }).filter((value) => isRefused(to, value));

/** A break that is called sure, and is none. */
const isWrong = (one: Break, from: Made, to: Made) => {
  if (!one.isSure) {
    return false;
  }

  const value = travel(one.value);
  // What a function says about a field beside it is not the question here.
  const { success, data } = from.plain.safeParse(value);

  // The first kind of a union that takes a value hides the ones after it, and drops what it does not know.
  const isSent =
    success && (from.isUnion || isDeepStrictEqual(travel(data), value));

  return !isSent || to.plain.safeParse(value).success;
};

test(`${CHANGES} changes: what is called safe is safe, and every sure break is a real one`, () => {
  const random = createRandom(SEED);
  const make = createMaker(random);
  const count = { safe: 0, sure: 0, unsure: 0 };
  const wrong: string[] = [];

  for (let at = 0; at < CHANGES && wrong.length < 5; at += 1) {
    const from = make(2);
    const to = random(5) === 0 ? make(2) : from.bend(2);
    const was = toShape(from.schema, "it", "sent");
    const is = toShape(to.schema, "it");
    const breaks = findBreaks(was, is);
    const sure = breaks.filter(({ isSure }) => isSure);

    const found = [
      ...breaks.filter((one) => isWrong(one, from, to)),
      ...(breaks.length === 0 ? findSilent(from, to) : []),
    ];

    wrong.push(
      ...found.map(
        (one) =>
          `${at}: ${JSON.stringify(one)}, ${JSON.stringify(was)} -> ${JSON.stringify(is)}`,
      ),
    );

    count.sure += sure.length;
    count.unsure += breaks.length - sure.length;
    count.safe += breaks.length === 0 ? 1 : 0;
  }

  expect(wrong).toEqual([]);
  // Whoever is never sure is never wrong either.
  expect(count.unsure / (count.sure + count.unsure)).toBeLessThan(0.2);
  expect(Math.min(count.safe, count.sure)).toBeGreaterThan(CHANGES / 10);
}, 300_000);
