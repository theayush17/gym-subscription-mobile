import { Platform } from 'react-native';

export const Colors = {
  background: '#09090D',
  surface: '#131218',
  surfaceElevated: '#1C1A24',
  surfaceMuted: '#0F0E13',
  border: '#2D263B',
  borderSubtle: '#211C2D',
  accent: '#E6B942',
  accentMuted: 'rgba(230, 185, 66, 0.14)',
  accentBorder: 'rgba(230, 185, 66, 0.38)',
  accentTextOn: '#120D04',
  brandViolet: '#9E52B2',
  brandVioletMuted: 'rgba(133, 58, 150, 0.18)',
  brandVioletBorder: 'rgba(158, 82, 178, 0.38)',
  brandCoral: '#B5796C',
  textPrimary: '#FFFFFF',
  textSecondary: '#B3AEC2',
  textMuted: '#7E7891',
  success: '#22C55E',
  successMuted: 'rgba(34, 197, 94, 0.15)',
  warning: '#F59E0B',
  warningMuted: 'rgba(245, 158, 11, 0.15)',
  danger: '#EF4444',
  dangerMuted: 'rgba(239, 68, 68, 0.15)',
  info: '#38BDF8',
  infoMuted: 'rgba(56, 189, 248, 0.15)',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const Typography = {
  hero: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800' as const,
    letterSpacing: -0.5,
  },
  h1: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  h2: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  h3: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
  overline: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700' as const,
    letterSpacing: 1.1,
    textTransform: 'uppercase' as const,
  },
  mono: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 13,
  },
} as const;
