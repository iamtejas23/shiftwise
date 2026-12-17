import { Alert, Linking } from 'react-native';

import {
  canAskNotificationPermissionAgainAsync,
  requestAfkNotificationPermissionsAsync,
} from '@/lib/afk-notifications';
import type { NotificationPermissionState } from '@/types/afk';

/**
 * Shows the system Allow / Don't allow prompt. Only when the system will no longer show it
 * (the user denied it permanently) does it offer to open the app's settings instead.
 */
export async function askForNotificationPermission(): Promise<NotificationPermissionState> {
  let state: NotificationPermissionState;
  try {
    state = await requestAfkNotificationPermissionsAsync();
  } catch {
    state = 'denied';
  }

  if (state === 'denied') {
    const canAskAgain = await canAskNotificationPermissionAgainAsync().catch(() => false);
    if (!canAskAgain) {
      Alert.alert(
        'Notifications are blocked',
        "Your phone won't show the prompt again. Allow notifications for Shiftwise in Settings.",
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open settings', onPress: () => void Linking.openSettings().catch(() => undefined) },
        ]
      );
    }
  }

  return state;
}
