import { Redirect } from 'expo-router';
import React from 'react';

export default function DashboardRedirectScreen() {
  return <Redirect href="/(tabs)/home" />;
}
