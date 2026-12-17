import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fontFamilies } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const theme = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    [fontFamilies.regular]: require('../assets/fonts/Barlow-Regular.ttf'),
    [fontFamilies.medium]: require('../assets/fonts/Barlow-Medium.ttf'),
    [fontFamilies.semibold]: require('../assets/fonts/Barlow-SemiBold.ttf'),
  });
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  useEffect(() => {
    let isActive = true;

    async function syncUpdateOnLaunch() {
      if (__DEV__ || !Updates.isEnabled) {
        return;
      }

      try {
        const update = await Updates.checkForUpdateAsync();

        if (!isActive || (!update.isAvailable && !update.isRollBackToEmbedded)) {
          return;
        }

        const fetchedUpdate = await Updates.fetchUpdateAsync();

        if (!isActive || (!fetchedUpdate.isNew && !fetchedUpdate.isRollBackToEmbedded)) {
          return;
        }

        await Updates.reloadAsync();
      } catch {
        // Stay on the cached bundle when startup update checks fail, including offline launches.
      }
    }

    void syncUpdateOnLaunch();

    return () => {
      isActive = false;
    };
  }, []);

  if (!ready) {
    return null;
  }

  return (
    <SafeAreaProvider style={{ backgroundColor: theme.color.bg }}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.color.bg },
        }}
      />
    </SafeAreaProvider>
  );
}
