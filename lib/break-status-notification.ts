/**
 * The ongoing break notification: "Break · 18 min left · ends 14:35" with Pause/Resume and Reset,
 * readable and usable from the lock screen. Separate from the reminder notifications, which are
 * unchanged. Android only; a no-op where expo-notifications can't run (web, Expo Go on Android).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { BREAK_STATUS_SOURCE, BREAK_STATUS_STORAGE_KEY } from '@/constants/afk';
import { getExpoNotificationsModule } from '@/lib/expo-notifications-client';

const NOTIFICATION_ID = 'break-status';
const CHANNEL_ID = 'break-status';
const CATEGORY_RUNNING = 'break-status-running';
const CATEGORY_PAUSED = 'break-status-paused';

export type BreakStatusAction = 'pause' | 'resume' | 'reset';

let setupPromise: Promise<void> | null = null;

function ensureSetupAsync() {
  const Notifications = getExpoNotificationsModule();
  if (!Notifications || Platform.OS !== 'android') {
    return Promise.resolve();
  }
  if (!setupPromise) {
    // Buttons don't open the app, so they work without unlocking.
    const inBackground = { opensAppToForeground: false };
    setupPromise = Promise.all([
      Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Break in progress',
        description: 'Time left in the current break, with Pause and Reset',
        importance: Notifications.AndroidImportance.LOW,
        sound: null,
        enableVibrate: false,
        showBadge: false,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      }),
      Notifications.setNotificationCategoryAsync(CATEGORY_RUNNING, [
        { identifier: 'pause', buttonTitle: 'Pause', options: inBackground },
        { identifier: 'reset', buttonTitle: 'Reset', options: inBackground },
      ]),
      Notifications.setNotificationCategoryAsync(CATEGORY_PAUSED, [
        { identifier: 'resume', buttonTitle: 'Resume', options: inBackground },
        { identifier: 'reset', buttonTitle: 'Reset', options: inBackground },
      ]),
    ])
      .then(() => undefined)
      .catch(() => {
        setupPromise = null;
      });
  }
  return setupPromise;
}

function clock(ms: number) {
  const date = new Date(ms);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function minutesLeft(remainingMs: number) {
  const minutes = Math.max(0, Math.ceil(remainingMs / 60_000));
  return minutes === 1 ? '1 min left' : `${minutes} min left`;
}

export function breakStatusCopy(
  status: 'running' | 'paused',
  remainingMs: number,
  durationMinutes: number,
  nowMs: number
) {
  return status === 'running'
    ? { title: `Break · ${minutesLeft(remainingMs)}`, body: `Ends ${clock(nowMs + remainingMs)}` }
    : { title: `Break paused · ${minutesLeft(remainingMs)}`, body: `Of ${durationMinutes} min` };
}

/** Shows or updates the notification in place (same id, so it never stacks). */
export async function showBreakStatusAsync(
  status: 'running' | 'paused',
  remainingMs: number,
  durationMinutes: number
) {
  const Notifications = getExpoNotificationsModule();
  if (!Notifications || Platform.OS !== 'android') {
    return;
  }
  await ensureSetupAsync();
  const copy = breakStatusCopy(status, remainingMs, durationMinutes, Date.now());
  await Notifications.scheduleNotificationAsync({
    identifier: NOTIFICATION_ID,
    content: {
      ...copy,
      sticky: true,
      autoDismiss: false,
      categoryIdentifier: status === 'running' ? CATEGORY_RUNNING : CATEGORY_PAUSED,
      priority: Notifications.AndroidNotificationPriority.LOW,
      data: { source: BREAK_STATUS_SOURCE },
    },
    trigger: { channelId: CHANNEL_ID },
  });
}

export async function hideBreakStatusAsync() {
  const Notifications = getExpoNotificationsModule();
  if (!Notifications || Platform.OS !== 'android') {
    return;
  }
  await Notifications.dismissNotificationAsync(NOTIFICATION_ID).catch(() => undefined);
}

/** Calls `onAction` when Pause, Resume or Reset is tapped on the notification. */
export function addBreakStatusActionListener(onAction: (action: BreakStatusAction) => void) {
  const Notifications = getExpoNotificationsModule();
  if (!Notifications) {
    return () => undefined;
  }
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    if (response.notification.request.content.data?.source !== BREAK_STATUS_SOURCE) {
      return;
    }
    const action = response.actionIdentifier;
    if (action === 'pause' || action === 'resume' || action === 'reset') {
      onAction(action);
    }
  });
  return () => subscription.remove();
}

// --- Setting: on by default, shared between the Break and Settings tabs.

const listeners = new Set<(enabled: boolean) => void>();
let cachedEnabled: boolean | null = null;

export async function loadBreakStatusEnabled() {
  if (cachedEnabled !== null) {
    return cachedEnabled;
  }
  try {
    cachedEnabled = (await AsyncStorage.getItem(BREAK_STATUS_STORAGE_KEY)) !== 'off';
  } catch {
    cachedEnabled = true;
  }
  return cachedEnabled;
}

export async function setBreakStatusEnabled(enabled: boolean) {
  cachedEnabled = enabled;
  listeners.forEach((listener) => listener(enabled));
  await AsyncStorage.setItem(BREAK_STATUS_STORAGE_KEY, enabled ? 'on' : 'off').catch(() => undefined);
}

export function subscribeBreakStatusEnabled(listener: (enabled: boolean) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
