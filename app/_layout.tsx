import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../utils/supabase';
import { isSigningUp } from '../utils/authFlow';

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // The initial auth event restores the saved session; later events keep routes in sync.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (isSigningUp() && nextSession) return;
      setSession(nextSession);
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (loading) return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator size="large" color="#008577" /></View>;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="budget" options={{ headerShown: true, title: 'Budget details' }} />
        <Stack.Screen name="purchase-preview" options={{ headerShown: true, title: 'Purchase preview', presentation: 'modal' }} />
        <Stack.Screen name="transaction" options={{ headerShown: true, title: 'Add transaction', presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
    </Stack>
  );
}
