import { Stack, useRouter } from 'expo-router';
import React, { useEffect } from 'react';

import { LoadingOverlay } from '@/components/common/LoadingOverlay';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';

export default function AdminLayout() {
  const router = useRouter();
  const { user, loading, isAdmin } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/(auth)/admin-login');
      return;
    }
    if (!isAdmin) {
      router.replace('/(tabs)/home');
    }
  }, [isAdmin, loading, router, user]);

  if (loading || !user || !isAdmin) {
    return <LoadingOverlay label="Verifying trainer permissions..." />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="users" />
      <Stack.Screen name="content" />
    </Stack>
  );
}
