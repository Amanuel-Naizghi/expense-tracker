import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="budget" options={{ title: "Budget details" }} />
      <Stack.Screen
        name="purchase-preview"
        options={{ title: "Purchase preview", presentation: "modal" }}
      />
      <Stack.Screen
        name="transaction"
        options={{ title: "Add transaction", presentation: "modal" }}
      />
    </Stack>
  );
}
