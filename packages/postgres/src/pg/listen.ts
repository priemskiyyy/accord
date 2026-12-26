/** The pools and connections that have a listener already, whatever the number of stores over them. */
const known = new WeakSet();

/** pg tells a connection that breaks to whoever has it, and else to its pool. Without a listener there, Node would end the process. The next question fails or gets a new connection, so nothing is hidden. */
export const listen = (target: unknown) => {
  if (typeof target !== "object" || target === null || known.has(target)) {
    return;
  }

  if (!("on" in target) || typeof target.on !== "function") {
    return;
  }

  Reflect.apply(target.on, target, [
    "error",
    () => {
      // Whoever asks next hears of it.
    },
  ]);
  known.add(target);
};
