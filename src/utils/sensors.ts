import { Platform } from 'react-native';
import { Pedometer } from 'expo-sensors';

export type StepSensorStatus = 'live' | 'ios_synced' | 'unavailable';

export async function startDevicePedometer({
  onTodayTotal,
  onStepDelta,
}: {
  onTodayTotal: (steps: number) => void;
  onStepDelta: (delta: number) => void;
}): Promise<{ status: StepSensorStatus; cleanup: () => void }> {
  if (Platform.OS === 'web') {
    return { status: 'unavailable', cleanup: () => {} };
  }

  try {
    const available = await Pedometer.isAvailableAsync();
    if (!available) {
      return { status: 'unavailable', cleanup: () => {} };
    }

    const perm = await Pedometer.requestPermissionsAsync();
    if (perm.status !== 'granted') {
      return { status: 'unavailable', cleanup: () => {} };
    }

    let status: StepSensorStatus = 'live';

    if (Platform.OS === 'ios') {
      try {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const now = new Date();
        const past = await Pedometer.getStepCountAsync(start, now);
        if (typeof past?.steps === 'number') {
          onTodayTotal(past.steps);
          status = 'ios_synced';
        }
      } catch {
        // Fall back to watchStepCount delta
      }
    }

    let lastWatchSteps = 0;
    const subscription = Pedometer.watchStepCount((result) => {
      const next = Number(result?.steps) || 0;
      const delta = next - lastWatchSteps;
      lastWatchSteps = next;
      if (delta > 0) {
        onStepDelta(delta);
      }
    });

    return {
      status,
      cleanup: () => {
        try {
          subscription.remove();
        } catch {
          // Ignore
        }
      },
    };
  } catch {
    return { status: 'unavailable', cleanup: () => {} };
  }
}

export function computeSleepHoursFromTimes(
  bedtimeHHMM: string,
  wakeHHMM: string
): number {
  const [bh, bm] = bedtimeHHMM.split(':').map(Number);
  const [wh, wm] = wakeHHMM.split(':').map(Number);
  if (
    !Number.isFinite(bh) ||
    !Number.isFinite(bm) ||
    !Number.isFinite(wh) ||
    !Number.isFinite(wm)
  ) {
    return 0;
  }

  const bedMins = bh * 60 + bm;
  let wakeMins = wh * 60 + wm;
  if (wakeMins <= bedMins) {
    wakeMins += 24 * 60;
  }
  const diffHours = (wakeMins - bedMins) / 60;
  return Number(Math.min(24, Math.max(0, diffHours)).toFixed(1));
}
