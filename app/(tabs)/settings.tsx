import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, StyleSheet, View } from 'react-native';

import { RosterBackupModal } from '@/components/roster/roster-backup-modal';
import { VoiceSheet } from '@/components/settings/voice-sheet';
import { ListGroup, ListRow, SwitchRow } from '@/components/ui/list-row';
import { useBreakStatusEnabled } from '@/hooks/use-break-status-notification';
import { setBreakStatusEnabled } from '@/lib/break-status-notification';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { REMINDER_STAGES } from '@/constants/afk';
import { space } from '@/constants/tokens';
import { useRoster } from '@/hooks/use-roster';
import { askForNotificationPermission } from '@/hooks/use-notification-permission';
import { useTheme } from '@/hooks/use-theme';
import { speakReminder } from '@/lib/afk-speech';
import { loadAfkPreferences, saveAfkPreferences } from '@/lib/afk-storage';
import { compareAppVersions, getLatestAppRelease, type LatestAppRelease } from '@/lib/app-updates';
import {
  buildFullBackupText,
  copyTextToClipboard,
  shareRosterBackupText,
} from '@/lib/roster-backup-share';

const CLOUDGRAINS_LOGO = {
  light: require('@/assets/brand/cloudgrains-logo-light.png'),
  dark: require('@/assets/brand/cloudgrains-logo-dark.png'),
};

function openLink(url: string) {
  void Linking.openURL(url).catch(() =>
    Alert.alert('Could not open link', url)
  );
}

const appVersion = Constants.expoConfig?.version ?? '1.0.0';

export default function SettingsScreen() {
  const roster = useRoster();
  const theme = useTheme();
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [permissionHint, setPermissionHint] = useState<string | null>(null);
  const [restoreModalVisible, setRestoreModalVisible] = useState(false);
  const [voiceSheetVisible, setVoiceSheetVisible] = useState(false);
  const breakStatusEnabled = useBreakStatusEnabled();
  const [releaseCheck, setReleaseCheck] = useState<
    | { status: 'checking' }
    | { status: 'up-to-date' }
    | { status: 'available'; release: LatestAppRelease }
    | { status: 'error' }
    | { status: 'unsupported' }
  >({ status: 'checking' });

  const checkForAppUpdate = useCallback(async () => {
    if (Platform.OS !== 'android') {
      setReleaseCheck({ status: 'unsupported' });
      return;
    }

    setReleaseCheck({ status: 'checking' });
    try {
      const release = await getLatestAppRelease();
      const comparison = compareAppVersions(release.version, appVersion);
      if (comparison === null) {
        throw new Error('Could not compare app versions.');
      }
      setReleaseCheck(comparison > 0 ? { status: 'available', release } : { status: 'up-to-date' });
    } catch {
      setReleaseCheck({ status: 'error' });
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void checkForAppUpdate();
    }, [checkForAppUpdate])
  );

  useFocusEffect(
    useCallback(() => {
      void loadAfkPreferences().then((prefs) => {
        setVoiceEnabled(prefs.voiceEnabled);
        setVibrationEnabled(prefs.vibrationEnabled);
      });
    }, [])
  );

  async function updatePreference(
    key: 'voiceEnabled' | 'vibrationEnabled',
    value: boolean
  ) {
    try {
      const prefs = await loadAfkPreferences();
      const next = { ...prefs, [key]: value };
      await saveAfkPreferences(next);
      if (key === 'voiceEnabled') {
        setVoiceEnabled(value);
      } else {
        setVibrationEnabled(value);
      }
    } catch {
      Alert.alert('Could not save setting', 'Please try again.');
    }
  }

  async function copyFullRosterBackup() {
    if (!roster.data) {
      return;
    }

    const shiftCount = roster.data.shifts.length;
    if (shiftCount === 0) {
      Alert.alert('Nothing to copy', 'Add shifts on the Roster tab first.');
      return;
    }

    try {
      await copyTextToClipboard(buildFullBackupText(roster.data));
      Alert.alert('Roster copied', 'Paste it into Notes, email or Drive. After a reinstall, use Restore from backup.');
    } catch {
      Alert.alert('Could not copy backup', 'Try sharing the backup or copy it again.');
    }
  }

  async function shareFullRosterBackup() {
    if (!roster.data || roster.data.shifts.length === 0) {
      Alert.alert('Nothing to share', 'Add shifts on the Roster tab first.');
      return;
    }

    try {
      await shareRosterBackupText('Shiftwise roster', buildFullBackupText(roster.data));
    } catch {
      Alert.alert('Could not share backup', 'Try copying the backup instead.');
    }
  }

  async function restoreFromBackup(text: string): Promise<boolean | string> {
    const result = await roster.importRosterBackup(text);
    if (!result.ok) {
      return result.message;
    }

    setRestoreModalVisible(false);
    Alert.alert('Roster restored', result.message);
    return true;
  }

  async function requestNotifications() {
    try {
      const state = await askForNotificationPermission();
      if (state === 'granted') {
        setPermissionHint('Notifications are on for breaks and shifts.');
        void roster.resyncNotifications();
      } else if (state === 'unsupported') {
        setPermissionHint(
          Platform.OS === 'web'
            ? 'Notifications are not available on web. Use the mobile app for reminders.'
            : 'Expo Go can’t send notifications. The installed app can.'
        );
      } else {
        setPermissionHint('Notifications are not allowed yet.');
      }
    } catch {
      setPermissionHint('Couldn’t check notification access. Try device settings.');
    }
  }

  async function openDeviceSettings() {
    try {
      await Linking.openSettings();
    } catch {
      setPermissionHint('Couldn’t open device settings. Open them from your phone’s Settings app.');
    }
  }

  async function testVoicePrompt() {
    try {
      await speakReminder(REMINDER_STAGES[0].message);
    } catch {
      Alert.alert('Voice prompt unavailable', 'Check that speech is available on this device.');
    }
  }

  function openAppUpdate(release: LatestAppRelease) {
    const targetUrl = release.apkUrl ?? release.pageUrl;
    Alert.alert(
      'Install Shiftwise update',
      release.apkUrl
        ? `Download version ${release.version}. When the download finishes, open the APK and follow Android’s install prompts. Android may ask you to allow installs from your browser.`
        : `Version ${release.version} is published, but its APK download was not found. Open the release page to check the available files.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: release.apkUrl ? 'Download APK' : 'Open release',
          onPress: () => {
            void Linking.openURL(targetUrl).catch(() =>
              Alert.alert('Could not open update', 'Check your internet connection and try again.')
            );
          },
        },
      ]
    );
  }

  const updateRow =
    releaseCheck.status === 'checking' ? (
      <ListRow
        icon="cloud-download-outline"
        title="Checking for updates…"
        trailing={<ActivityIndicator color={theme.color.ink} />}
      />
    ) : releaseCheck.status === 'available' ? (
      <ListRow
        icon="cloud-download-outline"
        title={`Update to ${releaseCheck.release.version}`}
        subtitle="Download and install the new APK"
        chevron
        onPress={() => openAppUpdate(releaseCheck.release)}
      />
    ) : releaseCheck.status === 'up-to-date' ? (
      <ListRow icon="checkmark-circle-outline" title="Up to date" value={`Version ${appVersion}`} />
    ) : releaseCheck.status === 'unsupported' ? (
      <ListRow icon="cloud-download-outline" title="Updates come from your app store" />
    ) : (
      <ListRow icon="cloud-offline-outline" title="Couldn’t check for updates" subtitle="Check your connection" />
    );

  return (
    <Screen title="Settings">
      <ListGroup title="Break">
        <SwitchRow
          icon="volume-high-outline"
          title="Voice prompts"
          subtitle="Speak each reminder"
          value={voiceEnabled}
          onValueChange={(value) => void updatePreference('voiceEnabled', value)}
        />
        <SwitchRow
          icon="phone-portrait-outline"
          title="Vibration"
          subtitle="Vibrate with each reminder"
          value={vibrationEnabled}
          onValueChange={(value) => void updatePreference('vibrationEnabled', value)}
        />
        <ListRow
          icon="mic-outline"
          title="Voice"
          subtitle="Choose how reminders sound"
          chevron
          onPress={() => setVoiceSheetVisible(true)}
        />
        <ListRow icon="play-circle-outline" title="Test voice" onPress={() => void testVoicePrompt()} />
        <SwitchRow
          icon="lock-closed-outline"
          title="Lock screen"
          subtitle="Show time left, with Pause, during a break"
          value={breakStatusEnabled}
          onValueChange={(value) => void setBreakStatusEnabled(value)}
        />
      </ListGroup>

      <ListGroup title="Shifts">
        <SwitchRow
          icon="alarm-outline"
          title="Shift reminders"
          subtitle="Before shifts start and end"
          value={roster.data?.remindersEnabled ?? true}
          onValueChange={(value) => void roster.setRemindersEnabled(value)}
        />
        <ListRow
          icon="refresh-outline"
          title="Resync reminders"
          subtitle={roster.syncMessage ?? undefined}
          onPress={() => void roster.resyncNotifications()}
        />
      </ListGroup>

      <ListGroup title="Backup">
        <ListRow icon="copy-outline" title="Copy full backup" onPress={() => void copyFullRosterBackup()} />
        <ListRow icon="share-social-outline" title="Share full backup" onPress={() => void shareFullRosterBackup()} />
        <ListRow
          icon="download-outline"
          title="Restore from backup"
          subtitle="Paste a full or month backup"
          chevron
          onPress={() => setRestoreModalVisible(true)}
        />
      </ListGroup>

      <ListGroup title="Notifications">
        <ListRow icon="notifications-outline" title="Allow notifications" onPress={() => void requestNotifications()} />
        <ListRow icon="open-outline" title="Open device settings" onPress={() => void openDeviceSettings()} />
        {permissionHint ? (
          <View style={{ paddingHorizontal: space.lg }}>
            <Text variant="secondary" tone="muted" accessibilityLiveRegion="polite">
              {permissionHint}
            </Text>
          </View>
        ) : null}
      </ListGroup>

      <ListGroup title="Updates">
        {updateRow}
        {releaseCheck.status !== 'checking' && releaseCheck.status !== 'unsupported' ? (
          <ListRow icon="refresh-outline" title="Check again" onPress={() => void checkForAppUpdate()} />
        ) : null}
      </ListGroup>

      <ListGroup title="About">
        <ListRow title="Shiftwise" value={`Version ${appVersion}`} />
        <View style={styles.builtBy}>
          <Text variant="secondary" tone="muted">
            Built by
          </Text>
          <Image
            accessibilityLabel="CloudGrains"
            accessibilityRole="image"
            contentFit="contain"
            source={theme.scheme === 'dark' ? CLOUDGRAINS_LOGO.dark : CLOUDGRAINS_LOGO.light}
            style={styles.logo}
          />
          <Text variant="secondary" tone="muted">
            Cloud infrastructure, DevOps and app development · Kolhapur, India
          </Text>
        </View>
        <ListRow
          icon="globe-outline"
          title="Website"
          value="cloudgrains.com"
          onPress={() => openLink('https://cloudgrains.com/')}
        />
        <ListRow
          icon="mail-outline"
          title="Email"
          value="hello@cloudgrains.com"
          onPress={() => openLink('mailto:hello@cloudgrains.com')}
        />
        <ListRow
          icon="code-slash-outline"
          title="GitHub"
          value="cloudgrains"
          onPress={() => openLink('https://github.com/cloudgrains')}
        />
        <ListRow title="Developer" value="Tejas Mane" />
      </ListGroup>

      <VoiceSheet visible={voiceSheetVisible} onClose={() => setVoiceSheetVisible(false)} />

      <RosterBackupModal
        visible={restoreModalVisible}
        title="Restore backup"
        hint="A full backup replaces the whole roster. A month backup replaces that month."
        onClose={() => setRestoreModalVisible(false)}
        onImport={restoreFromBackup}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  builtBy: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  logo: {
    // Source artwork is 600x124.
    aspectRatio: 600 / 124,
    width: 180,
  },
});
