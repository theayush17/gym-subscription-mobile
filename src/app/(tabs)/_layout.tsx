import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HomeSideDrawer } from '@/components/home/HomeSideDrawer';
import { Colors, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { HomeDrawerProvider, useHomeDrawer } from '@/hooks/useHomeDrawer';
import { cancelRazorpayAutopay } from '@/services/api';
import { getFriendlyErrorMessage } from '@/utils/errors';

function TabsWithDrawer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  const { user, profile, subscriptionState, refreshProfile } = useAuth();
  const { drawerOpen, closeDrawer } = useHomeDrawer();
  const [cancellingAutopay, setCancellingAutopay] = useState(false);

  const displayName = profile?.name || user?.email?.split('@')[0] || 'Member';
  const email = profile?.email || user?.email;

  const handleGoPlans = useCallback(() => {
    closeDrawer();
    router.push('/(tabs)/plans');
  }, [closeDrawer, router]);

  const handleGoProfile = useCallback(() => {
    closeDrawer();
    router.push('/(tabs)/profile');
  }, [closeDrawer, router]);

  const handleGoProgress = useCallback(() => {
    closeDrawer();
    router.push('/progress');
  }, [closeDrawer, router]);

  const handleGoLeaderboard = useCallback(() => {
    closeDrawer();
    router.push('/leaderboard');
  }, [closeDrawer, router]);

  const handleGoSettings = useCallback(() => {
    closeDrawer();
    router.push('/settings');
  }, [closeDrawer, router]);

  const handleCancelAutopay = useCallback(() => {
    const subId = profile?.subscription?.razorpaySubscriptionId;
    if (!user?.uid || !subId) return;
    Alert.alert(
      'Cancel AutoPay?',
      'Automatic monthly renewal will be stopped. Your current membership stays active until its expiry date.',
      [
        { text: 'Keep AutoPay', style: 'cancel' },
        {
          text: 'Cancel AutoPay',
          style: 'destructive',
          onPress: async () => {
            setCancellingAutopay(true);
            try {
              const res = await cancelRazorpayAutopay({
                userId: user.uid,
                subscriptionId: subId,
              });
              if (!res.success) {
                throw new Error(res.error || 'Failed to cancel AutoPay.');
              }
              await refreshProfile(true);
              Alert.alert('AutoPay Cancelled', 'Auto-renewal has been disabled.');
            } catch (error) {
              Alert.alert(
                'Error',
                getFriendlyErrorMessage(error, 'Could not cancel AutoPay.')
              );
            } finally {
              setCancellingAutopay(false);
            }
          },
        },
      ]
    );
  }, [profile?.subscription?.razorpaySubscriptionId, refreshProfile, user]);

  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: Colors.accent,
          tabBarInactiveTintColor: Colors.textMuted,
          tabBarStyle: {
            backgroundColor: Colors.surface,
            borderTopColor: Colors.borderSubtle,
            borderTopWidth: 1,
            height: 58 + bottomInset,
            paddingTop: 6,
            paddingBottom: bottomInset,
          },
          tabBarLabelStyle: {
            ...Typography.caption,
            fontSize: 11,
            fontWeight: '600',
          },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'home' : 'home-outline'}
                size={22}
                color={typeof color === 'string' ? color : Colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="plans"
          options={{
            title: 'Plans',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'ribbon' : 'ribbon-outline'}
                size={22}
                color={typeof color === 'string' ? color : Colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            title: 'History',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'receipt' : 'receipt-outline'}
                size={22}
                color={typeof color === 'string' ? color : Colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'person' : 'person-outline'}
                size={22}
                color={typeof color === 'string' ? color : Colors.textMuted}
              />
            ),
          }}
        />
      </Tabs>

      <HomeSideDrawer
        visible={drawerOpen}
        onClose={closeDrawer}
        displayName={displayName}
        email={email}
        profile={profile}
        subscriptionState={subscriptionState}
        onPressPlans={handleGoPlans}
        onPressEditMetrics={handleGoProfile}
        onPressProgress={handleGoProgress}
        onPressLeaderboard={handleGoLeaderboard}
        onPressSettings={handleGoSettings}
        onCancelAutopay={handleCancelAutopay}
        cancellingAutopay={cancellingAutopay}
      />
    </View>
  );
}

export default function TabsLayout() {
  return (
    <HomeDrawerProvider>
      <TabsWithDrawer />
    </HomeDrawerProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
