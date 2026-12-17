import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { DayDetail } from '@/components/roster/day-detail';
import { MonthBackupSheet } from '@/components/roster/month-backup-sheet';
import { MonthCalendar } from '@/components/roster/month-calendar';
import { NextShift } from '@/components/roster/next-shift';
import { RosterBackupModal } from '@/components/roster/roster-backup-modal';
import { ShiftEditorModal } from '@/components/roster/shift-editor-modal';
import { TemplatesSheet } from '@/components/roster/templates-sheet';
import { Button } from '@/components/ui/button';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { space } from '@/constants/tokens';
import { useHolidays } from '@/hooks/use-holidays';
import { askForNotificationPermission } from '@/hooks/use-notification-permission';
import { useNow } from '@/hooks/use-now';
import { useRoster } from '@/hooks/use-roster';
import { formatDateKey, formatMonthYear, parseDateKey } from '@/lib/roster-dates';
import { shiftOverlapsMonth } from '@/lib/roster-weekdays';
import type { RosterShift } from '@/types/roster';

type OpenSheet = 'templates' | 'backup' | 'restore' | null;

export default function RosterScreen() {
  const roster = useRoster();
  const holidayStore = useHolidays();
  const now = useNow();

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(formatDateKey(now));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<OpenSheet>(null);

  const shifts = useMemo(() => roster.data?.shifts ?? [], [roster.data?.shifts]);
  const holidays = useMemo(() => holidayStore.holidays ?? [], [holidayStore.holidays]);
  const editingShift = shifts.find((shift) => shift.id === editingId) ?? null;

  const holidayNamesByDate = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const holiday of holidays) {
      map[holiday.date] = [...(map[holiday.date] ?? []), holiday.name];
    }
    return map;
  }, [holidays]);

  const holidayIconsByDate = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const holiday of holidays) {
      map[holiday.date] = [...(map[holiday.date] ?? []), holiday.icon ?? ''];
    }
    return map;
  }, [holidays]);

  const monthShiftCount = useMemo(
    () => shifts.filter((shift) => shiftOverlapsMonth(shift, viewYear, viewMonth)).length,
    [shifts, viewMonth, viewYear]
  );

  function showMonth(delta: number) {
    const date = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(date.getFullYear());
    setViewMonth(date.getMonth());
    // Coming back to the current month selects today rather than the 1st.
    const isCurrentMonth =
      date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    setSelectedDateKey(formatDateKey(isCurrentMonth ? now : date));
  }

  function selectDate(dateKey: string) {
    setSelectedDateKey(dateKey);
    const parsed = parseDateKey(dateKey);
    if (parsed) {
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
  }

  async function addShift() {
    const id = await roster.addShift(selectedDateKey);
    if (id) {
      setEditingId(id);
    }
  }

  function patchEditing(patch: Partial<RosterShift>) {
    if (editingId) {
      void roster.updateShift(editingId, patch);
    }
  }

  async function restoreFromBackup(text: string): Promise<boolean | string> {
    const result = await roster.importRosterBackup(text);
    if (!result.ok) {
      return result.message;
    }
    setSheet(null);
    Alert.alert('Roster restored', result.message);
    return true;
  }

  return (
    <Screen
      loading={!roster.isReady}
      footer={
        <Button
          icon="add-outline"
          label="Add shift"
          accessibilityHint="Adds a shift on the selected day and opens it"
          onPress={() => void addShift()}
          style={styles.addButton}
        />
      }>
      {roster.syncMessage ? (
        <ListGroup>
          {roster.syncStatus === 'denied' ? (
            <ListRow
              icon="notifications-off-outline"
              title="Notifications are off"
              subtitle="Tap to allow shift reminders"
              onPress={() =>
                void askForNotificationPermission().then((state) => {
                  if (state === 'granted') void roster.resyncNotifications();
                })
              }
            />
          ) : (
            <ListRow
              icon="notifications-off-outline"
              title="Reminders need attention"
              subtitle={roster.syncMessage}
              onPress={() => void roster.resyncNotifications()}
              accessibilityHint="Tries to set up reminders again"
            />
          )}
        </ListGroup>
      ) : null}

      <NextShift shifts={shifts} now={now} onSelectDate={selectDate} />

      <MonthCalendar
        year={viewYear}
        month={viewMonth}
        selectedDateKey={selectedDateKey}
        todayKey={formatDateKey(now)}
        shifts={shifts}
        holidayIconsByDate={holidayIconsByDate}
        holidayNamesByDate={holidayNamesByDate}
        onSelectDate={selectDate}
        onPrevMonth={() => showMonth(-1)}
        onNextMonth={() => showMonth(1)}
      />

      <DayDetail
        dateKey={selectedDateKey}
        shifts={shifts}
        holidays={holidays.filter((holiday) => holiday.date === selectedDateKey)}
        now={now}
        onEdit={setEditingId}
        onToggleEnabled={(id, enabled) => void roster.updateShift(id, { enabled })}
      />

      <View style={styles.tools}>
        <Text accessibilityRole="header" variant="secondary" weight="semibold" tone="muted">
          Planning
        </Text>
        <ListGroup>
          <ListRow
            icon="layers-outline"
            title="2-week templates"
            subtitle="Fill two weeks with a pattern"
            chevron
            onPress={() => setSheet('templates')}
          />
          <ListRow
            icon="cloud-upload-outline"
            title={`${formatMonthYear(viewYear, viewMonth)} backup`}
            subtitle="Copy, share or restore this month"
            chevron
            onPress={() => setSheet('backup')}
          />
        </ListGroup>
      </View>

      <TemplatesSheet
        visible={sheet === 'templates'}
        initialStartDateKey={selectedDateKey}
        onClose={() => setSheet(null)}
        onApplyOne={(templateId, start, offs) => roster.applyShiftTemplate(templateId, start, offs)}
        onApplyAll={(start, offs) => roster.applyAllShiftTemplates(start, offs)}
      />

      {roster.data ? (
        <MonthBackupSheet
          visible={sheet === 'backup'}
          data={roster.data}
          year={viewYear}
          month={viewMonth}
          shiftCount={monthShiftCount}
          onClose={() => setSheet(null)}
          onOpenRestore={() => setSheet('restore')}
        />
      ) : null}

      <RosterBackupModal
        visible={sheet === 'restore'}
        title="Restore backup"
        hint="A month backup replaces that month's shifts. A full backup replaces the whole roster."
        onClose={() => setSheet(null)}
        onImport={restoreFromBackup}
      />

      {editingShift ? (
        <ShiftEditorModal
          visible
          shift={editingShift}
          onClose={() => setEditingId(null)}
          onSave={patchEditing}
          onDelete={() => {
            void roster.removeShift(editingShift.id);
            setEditingId(null);
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tools: {
    gap: space.sm,
  },
  addButton: {
    alignSelf: 'flex-end',
  },
});
