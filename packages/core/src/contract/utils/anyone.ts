import { guard } from "src/contract/utils/guard";

/** Everybody may come in. It has to be said, so that nothing is open by accident. */
export const anyone = guard("anyone", { isDoor: true });
