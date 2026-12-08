import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';

const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#065f46',
        headerTitleStyle: { fontWeight: '600' },
        sceneStyle: { backgroundColor: '#fafaf9' },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: icon('⌂') }} />
      <Tabs.Screen name="send" options={{ title: 'Send', tabBarIcon: icon('↗') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('☰') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('◉') }} />
    </Tabs>
  );
}
