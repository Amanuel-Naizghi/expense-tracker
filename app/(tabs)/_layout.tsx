import { Tabs } from 'expo-router';
import { Alert, Pressable, Text } from 'react-native';
import { supabase } from '../../utils/supabase';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: '#007F7A',
      headerRight: () => (
        <Pressable accessibilityRole="button" onPress={async () => {
          const { error } = await supabase.auth.signOut();
          if (error) Alert.alert('Unable to sign out', error.message);
        }} style={{ paddingHorizontal: 16, minHeight: 48, justifyContent: 'center' }}>
          <Text style={{ color: '#007F7A', fontWeight: '600' }}>Sign out</Text>
        </Pressable>
      ),
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
      <Tabs.Screen name="bills" options={{ title: 'Bills' }} />
      <Tabs.Screen name= "charts"options={{ title: 'Charts' }} />
    </Tabs>
  );
}
