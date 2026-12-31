import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/common/Avatar';
import { BmiSummaryCard } from '@/components/home/BmiSummaryCard';
import { MembershipCard } from '@/components/home/MembershipCard';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import type { SubscriptionState, UserProfile } from '@/types/models';

type HomeSideDrawerProps = {
  visible: boolean;
  onClose: () => void;
  displayName: string;
  email?: string | null;
  profile: UserProfile | null;
  subscriptionState: SubscriptionState;
  onPressPlans: () => void;
  onPressEditMetrics: () => void;
  onPressProgress: () => void;
  onPressLeaderboard: () => void;
  onPressSettings: () => void;
  onCancelAutopay?: () => void;
  cancellingAutopay?: boolean;
};

export const HomeSideDrawer = React.memo(function HomeSideDrawer({
  visible,
  onClose,
  displayName,
  email,
  profile,
  subscriptionState,
  onPressPlans,
  onPressEditMetrics,
  onPressProgress,
  onPressLeaderboard,
  onPressSettings,
  onCancelAutopay,
  cancellingAutopay,
}: HomeSideDrawerProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(Math.round(width * 0.86), 360);

  const [progress] = useState(() => new Animated.Value(visible ? 1 : 0));
  const lastVisibleRef = useRef(visible);

  useEffect(() => {
    if (lastVisibleRef.current === visible) return;
    lastVisibleRef.current = visible;

    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? 155 : 125,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress, visible]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose, visible]);

  const handleClose = useCallback(() => onClose(), [onClose]);

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-drawerWidth, 0],
  });

  return (
    <View
      pointerEvents={visible ? 'auto' : 'none'}
      style={styles.overlayRoot}
    >
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable
          style={styles.backdropPress}
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel="Close side menu"
        />
      </Animated.View>

      <Animated.View
        renderToHardwareTextureAndroid
        style={[
          styles.drawer,
          {
            width: drawerWidth,
            paddingTop: Math.max(insets.top + Spacing.sm, Spacing.lg),
            paddingBottom: Math.max(insets.bottom + Spacing.md, Spacing.xl),
            transform: [{ translateX }],
          },
        ]}
      >
        <View style={styles.drawerHeader}>
          <View style={styles.userBlock}>
            <Avatar
              name={displayName}
              email={email}
              photoUrl={profile?.photoUrl}
              size={44}
            />
            <View style={styles.userTextWrap}>
              <Text style={styles.overline}>Member Hub</Text>
              <Text style={styles.userName} numberOfLines={1}>
                {displayName}
              </Text>
              {email ? (
                <Text style={styles.userEmail} numberOfLines={1}>
                  {email}
                </Text>
              ) : null}
            </View>
          </View>

          <Pressable
            onPress={handleClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close side menu"
            style={({ pressed }) => [
              styles.closeButton,
              pressed && styles.closeButtonPressed,
            ]}
          >
            <Ionicons name="close" size={20} color={Colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.navGroup}>
            <DrawerLink
              icon="trending-up-outline"
              title="Progress & Check-Ins"
              subtitle="Weight graph, measurements, photos & PRs"
              onPress={onPressProgress}
            />
            <DrawerLink
              icon="trophy-outline"
              title="Challenge & Leaderboard"
              subtitle="Raw PR rankings & monthly consistency"
              onPress={onPressLeaderboard}
            />
            <DrawerLink
              icon="notifications-outline"
              title="Reminders & Settings"
              subtitle="Daily workout, hydration & expiry alerts"
              onPress={onPressSettings}
            />
          </View>

          <MembershipCard
            subscription={profile?.subscription}
            subscriptionState={subscriptionState}
            onPressPlans={onPressPlans}
            onCancelAutopay={onCancelAutopay}
            cancellingAutopay={cancellingAutopay}
          />

          <BmiSummaryCard
            profile={profile}
            onPressEdit={onPressEditMetrics}
          />
        </ScrollView>
      </Animated.View>
    </View>
  );
});

function DrawerLink({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.drawerLink, pressed && styles.drawerLinkPressed]}
    >
      <View style={styles.drawerLinkIcon}>
        <Ionicons name={icon} size={18} color={Colors.accent} />
      </View>
      <View style={styles.drawerLinkText}>
        <Text style={styles.drawerLinkTitle}>{title}</Text>
        <Text style={styles.drawerLinkSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    elevation: 24,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
  },
  backdropPress: {
    flex: 1,
  },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: Colors.background,
    borderRightWidth: 1,
    borderRightColor: Colors.border,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.lg,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  userBlock: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  userTextWrap: {
    flex: 1,
    gap: 2,
  },
  overline: {
    ...Typography.overline,
    color: Colors.accent,
    fontSize: 10,
  },
  userName: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  userEmail: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontSize: 12,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonPressed: {
    opacity: 0.8,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  navGroup: {
    gap: Spacing.sm,
  },
  drawerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  drawerLinkPressed: {
    borderColor: Colors.accentBorder,
    opacity: 0.9,
  },
  drawerLinkIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerLinkText: {
    flex: 1,
    gap: 2,
  },
  drawerLinkTitle: {
    ...Typography.h3,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  drawerLinkSub: {
    ...Typography.caption,
    fontSize: 11,
    color: Colors.textSecondary,
  },
});
