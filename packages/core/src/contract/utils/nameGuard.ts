import type { Guard } from "src/contract/types/Guard";

/** A guard with what this operation asks of it, as somebody would write it: `plan("pro")`. */
export const nameGuard = ({ name, options }: Guard) => {
  if (options === null) {
    return name;
  }

  return `${name}(${JSON.stringify(options)})`;
};
