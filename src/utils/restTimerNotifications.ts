import { Platform, Vibration } from 'react-native';
import * as Notifications from 'expo-notifications';
import type {
  AndroidImportance,
  AndroidNotificationVisibility,
} from 'expo-notifications';

let handlerConfigured = false;

export function ensureNotificationHandlerConfigured(): void {
  if (Platform.OS === 'web' || handlerConfigured) return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  } catch {
    // Ignore if native module is unavailable in an older runtime
  }
}

export async function ensureRestTimerChannelAndPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch {
          // Ignore
        }
      }
      return Notification.permission === 'granted';
    }
    return false;
  }

  try {
    ensureNotificationHandlerConfigured();

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('rest-timer', {
        name: 'Rest Timer Alerts',
        importance: 7 as AndroidImportance,
        vibrationPattern: [0, 400, 150, 400, 150, 400],
        enableVibrate: true,
        sound: 'default',
        lockscreenVisibility: 1 as AndroidNotificationVisibility,
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function scheduleRestCompleteNotification(
  seconds: number,
  exerciseTitle?: string
): Promise<string | null> {
  if (seconds <= 0) return null;
  if (Platform.OS === 'web') {
    await ensureRestTimerChannelAndPermission();
    return null;
  }

  try {
    const granted = await ensureRestTimerChannelAndPermission();
    if (!granted) return null;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Rest Complete! 💪',
        body: exerciseTitle
          ? `Time for your next set on ${exerciseTitle}`
          : 'Rest timer finished — start your next set!',
        sound: 'default',
        vibrate: [0, 400, 150, 400, 150, 400],
        priority: Notifications.AndroidNotificationPriority.MAX,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(seconds)),
        channelId: Platform.OS === 'android' ? 'rest-timer' : undefined,
      },
    });
    return id;
  } catch {
    return null;
  }
}

export async function cancelScheduledRestNotification(
  notificationId: string | null
): Promise<void> {
  if (!notificationId || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Ignore cancellation error
  }
}

export function triggerForegroundRestBuzz(exerciseTitle?: string): void {
  if (Platform.OS !== 'web') {
    try {
      Vibration.vibrate([0, 400, 150, 400, 150, 400]);
    } catch {
      // Ignore vibration failure
    }
    return;
  }

  // Web audio chime + browser notification
  if (typeof window !== 'undefined') {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        [0, 0.22, 0.44].forEach((offset) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = 880;
          gain.gain.setValueAtTime(0.18, ctx.currentTime + offset);
          gain.gain.exponentialRampToValueAtTime(
            0.001,
            ctx.currentTime + offset + 0.16
          );
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + offset);
          osc.stop(ctx.currentTime + offset + 0.17);
        });
      }
    } catch {
      // Ignore Web Audio restriction
    }

    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Rest Complete!', {
          body: exerciseTitle
            ? `Time for your next set on ${exerciseTitle}`
            : 'Start your next set!',
        });
      } catch {
        // Ignore
      }
    }
  }
}

export async function syncWaterReminderNotifications(
  enabled: boolean,
  times: string[]
): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of existing) {
      if ((item.content?.data as { kind?: string } | undefined)?.kind === 'water_reminder') {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }

    if (!enabled || times.length === 0) return;
    const granted = await ensureRestTimerChannelAndPermission();
    if (!granted) return;

    for (const timeStr of times) {
      const [hStr, mStr] = timeStr.split(':');
      const hour = Number(hStr);
      const minute = Number(mStr);
      if (!Number.isInteger(hour) || !Number.isInteger(minute)) continue;
      if (hour < 0 || hour > 23 || minute < 0 || minute > 59) continue;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Hydration Reminder 💧',
          body: `Time for a glass of water (${timeStr}) to stay on track.`,
          sound: 'default',
          vibrate: [0, 300, 150, 300],
          data: { kind: 'water_reminder', time: timeStr },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: Platform.OS === 'android' ? 'rest-timer' : undefined,
        },
      });
    }
  } catch {
    // Ignore if notification scheduling fails
  }
}
