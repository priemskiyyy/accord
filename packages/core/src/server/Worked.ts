/** Work that has answered, and did not fail. Whatever stands in the answer, it is no refusal. */
export class Worked {
  value: unknown;

  constructor(value: unknown) {
    this.value = value;
  }
}
