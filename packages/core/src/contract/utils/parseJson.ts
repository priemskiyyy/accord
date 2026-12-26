/** Reads JSON, or says that it is none. */
export const parseJson = (
  text: string,
): { isRead: true; value: unknown } | { isRead: false } => {
  try {
    const value: unknown = JSON.parse(text);

    return { isRead: true, value };
  } catch {
    return { isRead: false };
  }
};
