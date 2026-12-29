import { useState } from "react";
import { FlatList, StyleSheet, Text, TextInput } from "react-native";
import { Folder } from "src/Folder";
import { match } from "ts-pattern";
import { useFoldersCreate } from "@/api/hooks/useFoldersCreate";
import { useFoldersList } from "@/api/hooks/useFoldersList";
import { explain } from "@/app/explain";

const styles = StyleSheet.create({
  input: { borderRadius: 8, borderWidth: 1, fontSize: 16, padding: 12 },
});

export const Folders = () => {
  const folders = useFoldersList();
  const create = useFoldersCreate();
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");

  const add = async () => {
    // The key of the keyboard can be pressed twice, and each press would be a folder of its own.
    if (create.isSending) {
      return;
    }

    const said = await create({ name });

    if (said.status !== "ok") {
      setProblem(explain(said));

      return;
    }

    setProblem("");
    setName("");
  };

  return (
    <>
      <TextInput
        accessibilityLabel="New folder"
        placeholder="New folder"
        returnKeyType="done"
        style={styles.input}
        value={name}
        onChangeText={setName}
        onSubmitEditing={add}
      />
      {create.isSending ? <Text>Sending.</Text> : null}
      {problem === "" ? null : <Text accessibilityRole="alert">{problem}</Text>}
      {match(folders)
        .with({ status: "pending" }, () => <Text>Loading.</Text>)
        .with({ status: "ok" }, ({ value, isOld, again }) => (
          <>
            {isOld ? <Text>This is from before.</Text> : null}
            <FlatList
              data={value}
              keyExtractor={({ id }) => id}
              refreshing={false}
              renderItem={({ item }) => <Folder folder={item} />}
              onRefresh={again}
            />
          </>
        ))
        .otherwise((other) => (
          <Text accessibilityRole="alert">{explain(other)}</Text>
        ))}
    </>
  );
};
