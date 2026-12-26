/** The operation behind an address, or a name that no operation has. Each one has a single address, or a rule in front of the server could be walked around with `folders.rename` or `folders%2Frename`. */
export const toOperation = (request: Request, path: string) => {
  if (
    path.includes(".") ||
    !new URL(request.url).pathname.endsWith(`/${path}`)
  ) {
    return "";
  }

  return path.replaceAll("/", ".");
};
