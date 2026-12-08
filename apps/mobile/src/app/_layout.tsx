import '../global.css';

import { SpaceGrotesk_700Bold, useFonts } from '@expo-google-fonts/space-grotesk';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SessionProvider, useSession } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { status } = useSession();
  const [fontsLoaded, fontError] = useFonts({ SpaceGrotesk_700Bold });
  // A font that fails to load falls back to the system font rather than blocking the app.
  const ready = status !== 'loading' && (fontsLoaded || !!fontError);

  // Keep the splash screen up until we know whether a saved session is still valid.
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  const signedIn = status === 'signedIn';
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="top-up"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: 'Top up',
            headerStyle: { backgroundColor: '#f5f1ea' },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: '#f5f1ea' },
          }}
        />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </SessionProvider>
  );
}
