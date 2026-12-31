import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View } from 'react-native';

import { AnimatedLaunchScreen } from '@/components/common/AnimatedLaunchScreen';
import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/hooks/useAuth';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, loading, authLoading, subscriptionState } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const isAppReady = !authLoading && (!user || !loading);

  useEffect(() => {
    if (authLoading) return;

    const firstSegment = segments[0];
    const inAuthGroup = firstSegment === '(auth)';
    const isRootIndex = !firstSegment;

    if (!user) {
      if (!inAuthGroup) {
        router.replace('/(auth)/login');
      }
      return;
    }

    // Wait for profile to resolve before redirecting signed-in users from auth/root screens
    if (loading) return;

    if (inAuthGroup || isRootIndex) {
      if (subscriptionState === 'active') {
        router.replace('/(tabs)/home');
      } else {
        router.replace('/(tabs)/plans');
      }
    }
  }, [authLoading, loading, router, segments, subscriptionState, user]);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="payment" />
        <Stack.Screen name="admin" />
        <Stack.Screen name="progress/index" />
        <Stack.Screen name="leaderboard/index" />
        <Stack.Screen name="settings/index" />
        <Stack.Screen name="dashboard/index" />
      </Stack>
      <AnimatedLaunchScreen isAppReady={isAppReady} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
