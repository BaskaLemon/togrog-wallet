import { Feather } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { DISPLAY_FONT } from '@/components/ui';

type IconName = 'home' | 'send' | 'clock' | 'user';
const icon = (name: IconName) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Feather name={name} size={22} color={color as string} />;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#101b33',
        tabBarInactiveTintColor: '#5e6579',
        tabBarStyle: { backgroundColor: '#fbf8f3', borderTopColor: '#e4ddd0' },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        headerStyle: { backgroundColor: '#f5f1ea' },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: DISPLAY_FONT, color: '#101b33' },
        sceneStyle: { backgroundColor: '#f5f1ea' },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="send" options={{ title: 'Send', tabBarIcon: icon('send') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('clock') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
