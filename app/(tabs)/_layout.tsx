import { router, Tabs } from "expo-router";

import { Pressable, Text } from "react-native";

function AddTransaction() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add transaction"
      style={{ padding: 12 }}
      onPress={() => router.push("/transaction")}
    >
      <Text style={{ color: "#08635F", fontSize: 16 }}>+ Add</Text>
    </Pressable>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#007F7A",
        headerRight: AddTransaction,
        tabBarIcon: () => null,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="history" options={{ title: "History" }} />
      <Tabs.Screen name="charts" options={{ title: "Charts" }} />
      <Tabs.Screen name="bills" options={{ title: "Bills" }} />
      <Tabs.Screen
        name="settings"
        options={{ title: "Settings", headerRight: () => null }}
      />
    </Tabs>
  );
}
