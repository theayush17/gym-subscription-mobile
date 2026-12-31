import { Ionicons } from '@expo/vector-icons';
import * as SplashScreen from 'expo-splash-screen';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';

import { APP_BRANDING } from '@/constants/branding';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';

type AnimatedLaunchScreenProps = {
  isAppReady: boolean;
};

export const AnimatedLaunchScreen = React.memo(function AnimatedLaunchScreen({
  isAppReady,
}: AnimatedLaunchScreenProps) {
  const [dismissed, setDismissed] = useState(false);
  const [introDone, setIntroDone] = useState(false);

  const splashHiddenRef = useRef(false);
  const exitStartedRef = useRef(false);

  // GPU-composited values (useNativeDriver: true for 60fps opening)
  const [containerOpacity] = useState(() => new Animated.Value(1));
  const [containerScale] = useState(() => new Animated.Value(1));

  const [logoScale] = useState(() => new Animated.Value(0.66));
  const [logoTranslateY] = useState(() => new Animated.Value(20));
  const [logoOpacity] = useState(() => new Animated.Value(0));

  const [goldRingScale] = useState(() => new Animated.Value(0.75));
  const [goldRingOpacity] = useState(() => new Animated.Value(0.55));
  const [violetRingScale] = useState(() => new Animated.Value(0.75));
  const [violetRingOpacity] = useState(() => new Animated.Value(0.45));

  const [pulseLoop] = useState(() => new Animated.Value(1));
  const [titleTranslateY] = useState(() => new Animated.Value(14));
  const [titleOpacity] = useState(() => new Animated.Value(0));
  const [barScaleX] = useState(() => new Animated.Value(0.01));
  const [taglineOpacity] = useState(() => new Animated.Value(0));

  const hideNativeSplashOnce = useCallback(() => {
    if (splashHiddenRef.current) return;
    splashHiddenRef.current = true;
    void SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    const splashTimer = setTimeout(hideNativeSplashOnce, 120);

    Animated.parallel([
      // Outer Gold aura wave
      Animated.parallel([
        Animated.timing(goldRingScale, {
          toValue: 2.05,
          duration: 820,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(goldRingOpacity, {
          toValue: 0,
          duration: 820,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),

      // Delayed Royal Violet outer wave
      Animated.sequence([
        Animated.delay(130),
        Animated.parallel([
          Animated.timing(violetRingScale, {
            toValue: 2.35,
            duration: 860,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(violetRingOpacity, {
            toValue: 0,
            duration: 860,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]),

      // Logo shield smooth spring-rise
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 7,
          tension: 82,
          useNativeDriver: true,
        }),
        Animated.timing(logoTranslateY, {
          toValue: 0,
          duration: 460,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // Staggered Eco Gym wordmark + Violet/Gold accent bar + Tagline
      Animated.sequence([
        Animated.delay(190),
        Animated.parallel([
          Animated.timing(titleOpacity, {
            toValue: 1,
            duration: 340,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(titleTranslateY, {
            toValue: 0,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(barScaleX, {
            toValue: 1,
            duration: 580,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),

      Animated.sequence([
        Animated.delay(340),
        Animated.timing(taglineOpacity, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    const minTimer = setTimeout(() => {
      setIntroDone(true);
    }, 1050);

    return () => {
      clearTimeout(splashTimer);
      clearTimeout(minTimer);
    };
  }, [
    barScaleX,
    goldRingOpacity,
    goldRingScale,
    hideNativeSplashOnce,
    logoOpacity,
    logoScale,
    logoTranslateY,
    taglineOpacity,
    titleOpacity,
    titleTranslateY,
    violetRingOpacity,
    violetRingScale,
  ]);

  // Subtle idle breathing pulse while auth/profile finishes loading
  useEffect(() => {
    if (!introDone || isAppReady || dismissed) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseLoop, {
          toValue: 1.045,
          duration: 560,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulseLoop, {
          toValue: 1,
          duration: 560,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [dismissed, introDone, isAppReady, pulseLoop]);

  // Smooth zoom-fade transition into the app
  useEffect(() => {
    if (!introDone || !isAppReady || exitStartedRef.current) return;
    exitStartedRef.current = true;

    Animated.parallel([
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 280,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(containerScale, {
        toValue: 1.04,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setDismissed(true);
      }
    });
  }, [containerOpacity, containerScale, introDone, isAppReady]);

  if (dismissed) {
    return null;
  }

  return (
    <Animated.View
      onLayout={hideNativeSplashOnce}
      pointerEvents={introDone && isAppReady ? 'none' : 'auto'}
      style={[
        styles.overlay,
        {
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      {/* Signature Eco Gym dual-tone ambient glow matching the logo gradient */}
      <View style={styles.ambientViolet} />
      <View style={styles.ambientGold} />

      <View style={styles.centerCluster}>
        <View style={styles.emblemStage}>
          <Animated.View
            style={[
              styles.ringViolet,
              {
                opacity: violetRingOpacity,
                transform: [{ scale: violetRingScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.ringGold,
              {
                opacity: goldRingOpacity,
                transform: [{ scale: goldRingScale }],
              },
            ]}
          />

          <Animated.View
            style={[
              styles.emblemShield,
              {
                opacity: logoOpacity,
                transform: [
                  { translateY: logoTranslateY },
                  { scale: Animated.multiply(logoScale, pulseLoop) },
                ],
              },
            ]}
          >
            {APP_BRANDING.customLogoSource ? (
              <Image
                source={APP_BRANDING.customLogoSource}
                style={styles.customLogo}
                resizeMode="contain"
              />
            ) : (
              <Ionicons name="barbell" size={44} color={Colors.accent} />
            )}
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.wordmarkBlock,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleTranslateY }],
            },
          ]}
        >
          <Text style={styles.brandTitle}>{APP_BRANDING.name.toUpperCase()}</Text>

          <View style={styles.dualBarTrack}>
            <Animated.View
              style={[
                styles.dualBarFill,
                {
                  transform: [{ scaleX: barScaleX }],
                },
              ]}
            >
              <View style={styles.barVioletHalf} />
              <View style={styles.barCoralDot} />
              <View style={styles.barGoldHalf} />
            </Animated.View>
          </View>
        </Animated.View>

        <Animated.Text style={[styles.brandTagline, { opacity: taglineOpacity }]}>
          {APP_BRANDING.tagline}
        </Animated.Text>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ambientViolet: {
    position: 'absolute',
    top: '18%',
    left: -40,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(133, 58, 150, 0.14)',
  },
  ambientGold: {
    position: 'absolute',
    bottom: '18%',
    right: -40,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(230, 185, 66, 0.11)',
  },
  centerCluster: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxl,
    gap: Spacing.lg,
  },
  emblemStage: {
    width: 126,
    height: 126,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringGold: {
    position: 'absolute',
    width: 98,
    height: 98,
    borderRadius: 49,
    borderWidth: 2,
    borderColor: Colors.accent,
  },
  ringViolet: {
    position: 'absolute',
    width: 98,
    height: 98,
    borderRadius: 49,
    borderWidth: 1.5,
    borderColor: Colors.brandViolet,
  },
  emblemShield: {
    width: 98,
    height: 98,
    borderRadius: 28,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.brandViolet,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.32,
    shadowRadius: 22,
    elevation: 12,
  },
  customLogo: {
    width: 66,
    height: 66,
  },
  wordmarkBlock: {
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  brandTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: 3.5,
  },
  dualBarTrack: {
    width: 148,
    height: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceElevated,
    overflow: 'hidden',
  },
  dualBarFill: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
  },
  barVioletHalf: {
    flex: 1,
    backgroundColor: Colors.brandViolet,
  },
  barCoralDot: {
    flex: 0.5,
    backgroundColor: Colors.brandCoral,
  },
  barGoldHalf: {
    flex: 1,
    backgroundColor: Colors.accent,
  },
  brandTagline: {
    ...Typography.overline,
    color: Colors.accent,
    letterSpacing: 2,
  },
});
