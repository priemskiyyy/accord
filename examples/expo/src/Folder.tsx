import type { OutputOf } from "@priemskiyyy/accord";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { Api } from "@/api/api";
import { useFoldersDelete } from "@/api/hooks/useFoldersDelete";
import { useFoldersRename } from "@/api/hooks/useFoldersRename";
import { explain } from "@/app/explain";

const styles = StyleSheet.create({
  row: { alignItems: "center", flexDirection: "row", gap: 12 },
  name: { flex: 1, fontSize: 16, paddingVertical: 12 },
});

export const Folder = ({
  folder: { id, name },
}: {
  folder: OutputOf<Api["folders"]["get"]>;
}) => {
  const rename = useFoldersRename();
  const remove = useFoldersDelete();
  const [problem, setProblem] = useState("");

  return (
    <View style={styles.row}>
      <TextInput
        key={name}
        accessibilityLabel={`Name of ${name}`}
        defaultValue={name}
        style={styles.name}
        onEndEditing={async ({ nativeEvent }) => {
          // Leaving the field ends the editing as well, also when nothing was written.
          if (nativeEvent.text === name) {
            return;
          }

          const said = await rename({ id, name: nativeEvent.text });

          setProblem(said.status === "ok" ? "" : explain(said));
        }}
      />
      <Pressable
        accessibilityLabel={`Delete ${name}`}
        accessibilityRole="button"
        disabled={remove.isSending}
        onPress={async () => {
          const said = await remove({ id });

          setProblem(said.status === "ok" ? "" : explain(said));
        }}
      >
        <Text>Delete</Text>
      </Pressable>
      {problem === "" ? null : <Text accessibilityRole="alert">{problem}</Text>}
    </View>
  );
};
