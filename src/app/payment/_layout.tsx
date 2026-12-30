import { Stack } from 'expo-router';
import React from 'react';

import { Colors } from '@/constants/theme';

export default function PaymentLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="success" />
      <Stack.Screen name="failure" />
    </Stack>
  );
}
