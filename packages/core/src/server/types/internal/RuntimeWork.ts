/** The work in its folders. The code asks for one operation of it by its path. */
export type RuntimeWork<Handler> = {
  [name: string]: Handler | RuntimeWork<Handler>;
};
