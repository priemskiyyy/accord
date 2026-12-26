import type { Stressed } from "@priemskiyyy/accord/testing";

const formatTime = (long: number) => {
  if (long < 10) {
    return `${long.toFixed(1)} ms`;
  }

  return `${Math.round(long)} ms`;
};

const formatSaid = (said: { [status: string]: number }) =>
  Object.entries(said)
    .map(([status, count]) => `${status} ${count}`)
    .join(", ");

const HEAD = {
  operation: "operation",
  asked: "asked",
  half: "half",
  most: "95 of 100",
  nearlyAll: "99 of 100",
  longest: "longest",
  said: "said",
};

type Line = typeof HEAD;

const createLine = (
  operation: string,
  asked: number,
  { half, most, nearlyAll, longest }: Stressed["took"],
  said: string,
): Line => ({
  operation,
  asked: `${asked}`,
  half: formatTime(half),
  most: formatTime(most),
  nearlyAll: formatTime(nearlyAll),
  longest: formatTime(longest),
  said,
});

const formatTable = (lines: Line[]) => {
  const measure = (name: keyof Line) =>
    Math.max(...lines.map((line) => line[name].length));

  const operation = measure("operation");
  const asked = measure("asked");
  const half = measure("half");
  const most = measure("most");
  const nearlyAll = measure("nearlyAll");
  const longest = measure("longest");

  // Names and words begin at the same place, and numbers end there.
  return lines.map((line) =>
    [
      line.operation.padEnd(operation),
      line.asked.padStart(asked),
      line.half.padStart(half),
      line.most.padStart(most),
      line.nearlyAll.padStart(nearlyAll),
      line.longest.padStart(longest),
      line.said,
    ]
      .join("  ")
      .trimEnd(),
  );
};

/** What a stress has to say, as somebody reads it. */
export const formatStressed = (
  { found, asked, perSecond, took, operations }: Stressed,
  devices: number,
) => {
  const lines = Object.entries(operations).map(([path, one]) =>
    createLine(path, one.asked, one.took, formatSaid(one.said)),
  );

  const end =
    found.length === 0
      ? ["All that they heard can be true."]
      : found.map((text) => `wrong  ${text}`);

  return [
    `${devices} devices, ${perSecond} answers in a second`,
    "",
    ...formatTable([HEAD, ...lines, createLine("all", asked, took, "")]),
    "",
    ...end,
    "",
  ].join("\n");
};
