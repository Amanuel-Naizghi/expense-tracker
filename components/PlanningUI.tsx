import { useCallback, useState, type PropsWithChildren } from "react";
import { useFocusEffect } from "expo-router";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { loadLedger, loadSettings, localMode } from "../services/planning";
import type { Ledger, Settings } from "../utils/planning";

export function usePlanning() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setError("");
      setLedger(null);
      setSettings(null);
      (async () => {
        try {
          const saved = await loadSettings();
          if (!active) return;
          setSettings(saved);
          const posted = await loadLedger();
          if (active) setLedger(posted);
        } catch {
          if (active)
            setError(
              "Could not load planning data. Check the connection and team database setup.",
            );
        }
      })();
      return () => {
        active = false;
      };
    }, [revision]),
  );
  return { settings, ledger, error, reload: () => refresh((n) => n + 1) };
}

export function Page({ children }: PropsWithChildren) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}
    >
      {localMode && (
        <Text style={{ color: "#435351" }}>
          On-device planning · Team transactions and bills are disconnected.
        </Text>
      )}
      {children}
    </ScrollView>
  );
}
export function Field({
  label,
  value,
  onChange,
  date = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  date?: boolean;
}) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontWeight: "600" }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        autoCapitalize="none"
        keyboardType={date ? "default" : "decimal-pad"}
        placeholder={date ? "YYYY-MM-DD" : "0.00"}
        style={{
          borderWidth: 1,
          borderColor: "#809592",
          padding: 12,
          borderRadius: 8,
          backgroundColor: "white",
        }}
      />
    </View>
  );
}
export function Action({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={{
        backgroundColor: disabled ? "#61716F" : "#08635F",
        padding: 14,
        borderRadius: 8,
        alignItems: "center",
      }}
    >
      <Text style={{ color: "white", fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
export function Notice({ text }: { text: string }) {
  return text ? (
    <Text accessibilityLiveRegion="polite" style={{ color: "#643721" }}>
      {text}
    </Text>
  ) : null;
}
export function Status({ state }: { state: ReturnType<typeof usePlanning> }) {
  return state.error ? (
    <>
      <Notice text={state.error} />
      <Action label="Retry" onPress={state.reload} />
    </>
  ) : !state.settings ? (
    <Text>Loading planning settings…</Text>
  ) : null;
}
