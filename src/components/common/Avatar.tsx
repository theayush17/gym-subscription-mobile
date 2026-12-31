import React from 'react';
import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Colors, Typography } from '@/constants/theme';

type AvatarProps = {
  name?: string;
  email?: string | null;
  photoUrl?: string | null;
  size?: number;
  variant?: 'accent' | 'solid';
  style?: ViewStyle;
};

export function getFirstInitial(name?: string, email?: string | null): string {
  const source = (name || email || 'M').trim();
  return (source.charAt(0) || 'M').toUpperCase();
}

export const Avatar = React.memo(function Avatar({
  name,
  email,
  photoUrl,
  size = 42,
  variant = 'accent',
  style,
}: AvatarProps) {
  const radius = Math.round(size / 2);
  const initial = getFirstInitial(name, email);
  const fontSize = Math.max(13, Math.round(size * 0.42));

  if (photoUrl) {
    return (
      <Image
        source={{ uri: photoUrl }}
        style={[
          {
            width: size,
            height: size,
            borderRadius: radius,
            borderWidth: 1,
            borderColor: Colors.accentBorder,
            backgroundColor: Colors.surfaceElevated,
          },
          style as never,
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        variant === 'solid' ? styles.solidBg : styles.accentBg,
        { width: size, height: size, borderRadius: radius },
        style,
      ]}
    >
      <Text
        style={[
          styles.initial,
          { fontSize },
          variant === 'solid' ? styles.solidText : styles.accentText,
        ]}
      >
        {initial}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentBg: {
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  solidBg: {
    backgroundColor: Colors.accent,
  },
  initial: {
    ...Typography.h3,
    fontWeight: '800',
  },
  accentText: {
    color: Colors.accent,
  },
  solidText: {
    color: Colors.accentTextOn,
  },
});
