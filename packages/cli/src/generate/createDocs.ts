import type { Failure, Guard, Operation } from "@priemskiyyy/accord";
import { nameGuard, toShape } from "@priemskiyyy/accord/tools";
import type { Source } from "src/contract/types/Source";
import { formatShape } from "src/generate/formatShape";
import { MARK } from "src/generate/MARK";

const describeKind = ({ kind, isPaged }: Operation) => {
  if (kind === "request") {
    return "Changes something.";
  }

  if (isPaged) {
    return "Reads a long list, a part at a time.";
  }

  return "Reads.";
};

const describeGuard = (guard: Guard) => `\`${nameGuard(guard)}\``;

const describeFailure = ({ code, status, data }: Failure) => {
  if (data === null) {
    return `\`${code}\` (${status})`;
  }

  return `\`${code}\` (${status}) with \`${formatShape(toShape(data, code))}\``;
};

const describeTwice = ({ needs, twice }: Operation) => {
  if (needs.some(({ name }) => name === "once")) {
    return "is done once";
  }

  if (twice === "harmless") {
    return "does no harm";
  }

  return "happens twice, so the client never repeats it by itself";
};

const describeOne = ({ path, operation }: Source) => {
  const { kind, input, output, fails, needs, from } = operation;
  const failures = [...needs.flatMap((guard) => guard.fails), ...fails];

  return [
    `## ${path}`,
    "",
    describeKind(operation),
    "",
    `- Input: \`${formatShape(toShape(input, path))}\``,
    `- Answer: \`${formatShape(toShape(output, path))}\``,
    `- Needs: ${needs.map(describeGuard).join(", ")}`,
    `- Fails with: ${[...new Set(failures.map(describeFailure)), "`invalid` (422)"].join(", ")}`,
    ...(kind === "request"
      ? [`- Sent twice: ${describeTwice(operation)}`]
      : []),
    ...(from.length > 0
      ? [`- Made of: ${from.map((one) => `\`${one}\``).join(", ")} as well`]
      : []),
    "",
  ];
};

/** The contract for people. */
export const createDocs = (sources: Source[], title: string) =>
  [
    `# ${title}`,
    "",
    `<!-- ${MARK}. Do not edit. -->`,
    "",
    ...sources.flatMap(describeOne),
  ].join("\n");
