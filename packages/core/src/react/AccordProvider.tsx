import type { ReactNode } from "react";
import type { Client } from "src/client/types/Client";
import { AccordContext } from "src/react/AccordContext";

/**
 * Gives the client to every hook below. It stands inside of TanStack Query's own provider.
 *
 * @example
 * ```tsx
 * <QueryClientProvider client={queryClient}>
 *   <AccordProvider client={client}>
 *     <App />
 *   </AccordProvider>
 * </QueryClientProvider>
 * ```
 */
export const AccordProvider = ({
  client,
  children,
}: {
  client: Client;
  children: ReactNode;
}) => <AccordContext value={client}>{children}</AccordContext>;
