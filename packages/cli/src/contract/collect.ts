import type { Dirent } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { isOperation } from "@priemskiyyy/accord/tools";
import { findProblems } from "src/contract/findProblems";
import { toPath } from "src/contract/toPath";
import type { Source } from "src/contract/types/Source";

const isContractFile = (file: string) =>
  file.endsWith(".ts") && !/\.(?:test|spec|d)\.ts$/.test(file);

const listFiles = async (folder: string) => {
  const all = await readdir(folder, { recursive: true, withFileTypes: true });

  const toFile = ({ parentPath, name }: Dirent) =>
    path.relative(folder, path.join(parentPath, name)).replaceAll("\\", "/");

  const files = all.flatMap((one) => {
    if (!one.isFile() || !isContractFile(one.name)) {
      return [];
    }

    return [toFile(one)];
  });

  const links = all.flatMap((one) => {
    if (!one.isSymbolicLink()) {
      return [];
    }

    return [toFile(one)];
  });

  return { files: [...files].sort(), links: [...links].sort() };
};

const readFolder = async (folder: string) => {
  try {
    return await listFiles(folder);
  } catch (error) {
    throw new Error(`There is no contract folder at ${folder}.`, {
      cause: error,
    });
  }
};

/** Loads every file of the contract folder. Each one is an operation, and its place is its name. */
export const collect = async (
  folder: string,
  load: (file: string) => Promise<{ default?: unknown }>,
) => {
  const { files, links } = await readFolder(folder);

  if (files.length + links.length === 0) {
    throw new Error(`There is no operation in ${folder} yet.`);
  }

  const problems = links.map(
    (file) =>
      `${file} is a link, and Accord follows none. Put the operation itself there.`,
  );

  const sources: Source[] = [];

  for (const file of files) {
    const { default: operation } = await load(path.join(folder, file));

    if (isOperation(operation)) {
      sources.push({ file, path: toPath(file), operation });
    } else {
      problems.push(
        `${file} exports no operation by default. Schemas and guards live outside of the contract folder.`,
      );
    }
  }

  problems.push(...findProblems(sources));

  if (problems.length > 0) {
    throw new Error(problems.join("\n"));
  }

  return sources;
};
