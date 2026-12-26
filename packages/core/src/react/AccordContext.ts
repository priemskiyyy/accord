import { createContext } from "react";
import type { Client } from "src/client/types/Client";

export const AccordContext = createContext<Client | null>(null);
