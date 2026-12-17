import { Alert } from 'react-native';

import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import {
  buildMonthBackupText,
  copyTextToClipboard,
  shareRosterBackupText,
} from '@/lib/roster-backup-share';
import { formatMonthYear } from '@/lib/roster-dates';
import type { RosterData } from '@/types/roster';

type MonthBackupSheetProps = {
  visible: boolean;
  data: RosterData;
  year: number;
  month: number;
  shiftCount: number;
  onClose: () => void;
  onOpenRestore: () => void;
};

export function MonthBackupSheet({
  visible,
  data,
  year,
  month,
  shiftCount,
  onClose,
  onOpenRestore,
}: MonthBackupSheetProps) {
  const monthLabel = formatMonthYear(year, month);

  async function copy() {
    if (shiftCount === 0) {
      Alert.alert('Nothing to copy', `There are no shifts in ${monthLabel}.`);
      return;
    }
    try {
      await copyTextToClipboard(buildMonthBackupText(data, year, month));
      Alert.alert('Copied', `Paste it into Notes or email. Restore it here after a reinstall.`);
    } catch {
      Alert.alert('Could not copy', 'Try Share instead.');
    }
  }

  async function share() {
    if (shiftCount === 0) {
      Alert.alert('Nothing to share', `There are no shifts in ${monthLabel}.`);
      return;
    }
    try {
      await shareRosterBackupText(`Roster ${monthLabel}`, buildMonthBackupText(data, year, month));
    } catch {
      Alert.alert('Could not share', 'Try Copy instead.');
    }
  }

  return (
    <Sheet visible={visible} title={`${monthLabel} backup`} onClose={onClose}>
      <Text tone="muted">
        {shiftCount} shift{shiftCount === 1 ? '' : 's'} this month. Keep the backup outside the app.
      </Text>
      <ListGroup>
        <ListRow icon="copy-outline" title="Copy month" onPress={() => void copy()} />
        <ListRow icon="share-social-outline" title="Share month" onPress={() => void share()} />
        <ListRow
          icon="download-outline"
          title="Restore month"
          subtitle="Paste a backup for this month"
          chevron
          onPress={onOpenRestore}
        />
      </ListGroup>
    </Sheet>
  );
}
