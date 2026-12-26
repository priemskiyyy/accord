import { loadProject } from "src/command/loadProject";
import type { Io } from "src/command/types/Io";
import { saveFiles } from "src/files/saveFiles";

/** Writes the files that come from the contract. */
export const runGenerate = async (io: Io) => {
  const { out, outName, files } = await loadProject(io);
  const { written, gone } = await saveFiles(out, files);

  for (const name of written) {
    io.out(`wrote    ${outName}/${name}`);
  }

  for (const name of gone) {
    io.out(`removed  ${outName}/${name}`);
  }

  if (written.length + gone.length === 0) {
    io.out("Everything is as the contract says.");
  }

  return 0;
};
