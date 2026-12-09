import { Tabs } from "expo-router";
import { Alert, Pressable, Text } from "react-native";
import { supabase } from "../../utils/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import GlobalTransactionAction from '../../components/GlobalTransactionAction';
import { TransactionRefreshContext } from '../../context/transactionRefresh';

export default function TabsLayout() {
  const [revision, setRevision] = useState(0);
  const notifyChange = useCallback(() => setRevision((value) => value + 1), []);
  const refreshContext = useMemo(() => ({ revision, notifyChange }), [revision, notifyChange]);
  return (
    <TransactionRefreshContext.Provider value={refreshContext}>
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#007F7A",
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <GlobalTransactionAction onSaved={notifyChange} />
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              const { error } = await supabase.auth.signOut();
              if (error) Alert.alert("Unable to sign out", error.message);
            }}
            style={{
              paddingHorizontal: 16,
              minHeight: 48,
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "#007F7A", fontWeight: "600" }}>
              Sign out
            </Text>
          </Pressable>
          </View>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="home-outline"
              size={size}
              color={focused ? "#007F7A" : "#64748B"}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="history"
        options={{
          title: "History",
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="time-outline"
              size={size}
              color={focused ? "#007F7A" : "#64748B"}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="bills"
        options={{
          title: "Bills",
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="receipt-outline"
              size={size}
              color={focused ? "#007F7A" : "#64748B"}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="charts"
        options={{
          title: "Charts",
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="pie-chart-outline"
              size={size}
              color={focused ? "#007F7A" : "#64748B"}
            />
          ),
        }}
      />
      <Tabs.Screen name="settings" options={{
        title: "Settings",
        tabBarIcon: ({ focused, size }) => <Ionicons name="settings-outline" size={size} color={focused ? "#007F7A" : "#64748B"} />,
      }} />
    </Tabs>
    </TransactionRefreshContext.Provider>
  );
}
