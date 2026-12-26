import type { Client } from "@priemskiyyy/accord/client";
import { AccordProvider } from "@priemskiyyy/accord/react";
import { QueryClientProvider } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Folders } from "src/Folders";
import { session } from "src/session";

const styles = StyleSheet.create({
  page: { flex: 1, gap: 12, padding: 24, paddingTop: 64 },
  title: { fontSize: 28, fontWeight: "600" },
});

export const App = ({
  client,
  queries,
}: {
  client: Client;
  queries: QueryClient;
}) => {
  const [told, setTold] = useState("");

  useEffect(() => {
    session.tell = setTold;
  }, []);

  return (
    <QueryClientProvider client={queries}>
      <AccordProvider client={client}>
        <View style={styles.page}>
          <Text style={styles.title}>Shop</Text>
          {told === "" ? null : <Text accessibilityRole="alert">{told}</Text>}
          <Folders />
        </View>
      </AccordProvider>
    </QueryClientProvider>
  );
};
