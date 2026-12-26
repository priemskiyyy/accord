/** A pattern with flags stands as `/a/i`. No pattern of its own begins with a bare slash. */
const FLAGGED = /^\/(.*)\/([a-z]+)$/s;

/** Reads a rule. Most want `u`, and an old one may not be allowed with it. */
export const createRule = (rule: string) => {
  const [, source = rule, flags = ""] = FLAGGED.exec(rule) ?? [];

  try {
    return new RegExp(source, `u${flags}`);
  } catch {
    return new RegExp(source, flags);
  }
};
