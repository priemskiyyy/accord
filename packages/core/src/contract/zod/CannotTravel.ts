export class CannotTravel extends Error {
  constructor(what: string, cause: unknown) {
    super(
      `Accord: ${what} has something in it that cannot travel as JSON. For a moment in time use z.iso.datetime().`,
      { cause },
    );
  }
}
