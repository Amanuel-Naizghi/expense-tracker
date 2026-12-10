import { useCallback, useState, type PropsWithChildren } from "react";
import { useFocusEffect } from "expo-router";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import { loadLedger, loadSettings } from "../services/planning";
import { localDate, type Ledger, type Settings } from "../utils/planning";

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
  const [showPicker, setShowPicker] = useState(false);
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const parsedDate = parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : null;
  const pickerDate = parsedDate && localDate(parsedDate) === value ? parsedDate : new Date();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontWeight: "600" }}>{label}</Text>
      {date && Platform.OS === 'web' ? (
        <input type="date" aria-label={label} value={value} onChange={(event) => onChange(event.currentTarget.value)}
          style={{ boxSizing: 'border-box', width: '100%', minHeight: 48, border: '1px solid #809592', padding: '0 12px', borderRadius: 8, backgroundColor: 'white', fontSize: 16 }} />
      ) : date ? (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value || 'Select a date'}`}
            onPress={() => setShowPicker(true)} style={{ borderWidth: 1, borderColor: '#809592', padding: 12, minHeight: 48, borderRadius: 8, backgroundColor: 'white', justifyContent: 'center' }}>
            <Text>{value || 'Select a date'}</Text>
          </Pressable>
          {showPicker ? <DateTimePicker value={pickerDate} mode="date" onChange={(event, selectedDate) => {
            if (Platform.OS === 'android') setShowPicker(false);
            if (event.type !== 'dismissed' && selectedDate) onChange(localDate(selectedDate));
          }} /> : null}
          {showPicker && Platform.OS === 'ios' ? <Pressable accessibilityRole="button" onPress={() => setShowPicker(false)} style={{ minHeight: 48, justifyContent: 'center' }}><Text>Done</Text></Pressable> : null}
        </>
      ) : (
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
      )}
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
