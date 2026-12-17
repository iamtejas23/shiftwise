import { Pressable, StyleSheet, View } from 'react-native';

import { FestivalIcon } from '@/components/holidays/festival-icon';
import { ThemedSwitch } from '@/components/ui/list-row';
import { Text } from '@/components/ui/text';
import { TimeBand } from '@/components/ui/time-band';
import { radius, space } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';
import { formatDateKey, parseDateKey } from '@/lib/roster-dates';
import { addDaysToDateKey } from '@/lib/roster-shift-dates';
import { formatWeekdaysSummary } from '@/lib/roster-weekdays';
import {
  daySegments,
  resolveShiftColor,
  shiftDurationLabel,
  shortWeekday,
  userChosenEmoji,
  type DaySegment,
} from '@/lib/shift-display';
import type { Holiday } from '@/types/holiday';
import type { RosterShift } from '@/types/roster';

type DayDetailProps = {
  dateKey: string;
  shifts: RosterShift[];
  holidays: Holiday[];
  now: Date;
  onEdit: (shiftId: string) => void;
  onToggleEnabled: (shiftId: string, enabled: boolean) => void;
};

function dayHeading(dateKey: string) {
  const date = parseDateKey(dateKey);
  return date
    ? date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
    : dateKey;
}

export function DayDetail({ dateKey, shifts, holidays, now, onEdit, onToggleEnabled }: DayDetailProps) {
  const theme = useTheme();
  const segments = daySegments(shifts, dateKey);
  const isToday = dateKey === formatDateKey(now);
  const nowMinute = isToday ? now.getHours() * 60 + now.getMinutes() : null;

  const bands = segments.map((segment, index) => ({
    key: `${segment.shift.id}-${index}`,
    start: segment.start,
    end: segment.end,
    color: resolveShiftColor(segment.shift, theme),
    fromPreviousDay: segment.fromPreviousDay,
    intoNextDay: segment.intoNextDay,
    muted: !segment.shift.enabled,
  }));

  const bandLabel = segments.length
    ? `Day timeline: ${segments
        .map((s) => `${s.shift.name} ${s.shift.startTime} to ${s.shift.endTime}`)
        .join('; ')}`
    : 'Day timeline: no shifts';

  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" variant="title">
        {isToday ? `Today, ${dayHeading(dateKey)}` : dayHeading(dateKey)}
      </Text>

      {holidays.map((holiday) => (
        <View key={holiday.id} style={styles.holiday}>
          {holiday.icon ? <FestivalIcon icon={holiday.icon} size={24} /> : null}
          <Text tone="muted">{holiday.name}</Text>
        </View>
      ))}

      <View style={[styles.bandPanel, { backgroundColor: theme.color.surface }]}>
        <TimeBand
          accessibilityLabel={bandLabel}
          height={40}
          nowMinute={nowMinute}
          segments={bands}
          showHours
        />
      </View>

      {segments.length === 0 ? (
        <Text tone="muted">No shifts. Use Add shift to plan one.</Text>
      ) : (
        <View>
          {segments.map((segment, index) => (
            <ShiftRow
              key={`${segment.shift.id}-${index}`}
              dateKey={dateKey}
              segment={segment}
              color={bands[index].color}
              onEdit={() => onEdit(segment.shift.id)}
              onToggleEnabled={(enabled) => onToggleEnabled(segment.shift.id, enabled)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function ShiftRow({
  dateKey,
  segment,
  color,
  onEdit,
  onToggleEnabled,
}: {
  dateKey: string;
  segment: DaySegment;
  color: string;
  onEdit: () => void;
  onToggleEnabled: (enabled: boolean) => void;
}) {
  const theme = useTheme();
  const { shift } = segment;
  const emoji = userChosenEmoji(shift);
  const crossNote = segment.fromPreviousDay
    ? `from ${shortWeekday(addDaysToDateKey(dateKey, -1))}`
    : segment.intoNextDay
      ? `→ ${shortWeekday(addDaysToDateKey(dateKey, 1))}`
      : null;
  const detail = [shiftDurationLabel(shift), formatWeekdaysSummary(shift.weekdays)]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityHint="Opens the shift editor"
        accessibilityLabel={`${shift.name}, ${shift.startTime} to ${shift.endTime}${
          crossNote ? `, ${crossNote.replace('→', 'until')}` : ''
        }${shift.enabled ? '' : ', turned off'}`}
        accessibilityRole="button"
        onPress={onEdit}
        style={({ pressed }) => [styles.rowMain, pressed && { backgroundColor: theme.color.pressed }]}>
        <View
          style={[
            styles.dot,
            shift.enabled ? { backgroundColor: color } : { borderColor: color, borderWidth: 2 },
          ]}
        />
        <View style={styles.rowCopy}>
          <View style={styles.rowTitle}>
            <Text weight="semibold" tabular>
              {shift.startTime} – {shift.endTime}
            </Text>
            {crossNote ? (
              <Text variant="secondary" tone="muted">
                {crossNote}
              </Text>
            ) : null}
          </View>
          <Text variant="secondary" tone="muted" numberOfLines={2}>
            {shift.enabled ? '' : 'Off · '}
            {emoji ? `${emoji} ` : ''}
            {shift.name} · {detail}
          </Text>
          {shift.notes ? (
            <Text variant="secondary" tone="muted" numberOfLines={1}>
              {shift.notes}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <View style={styles.switch}>
        <ThemedSwitch
          accessibilityLabel={`${shift.name} on`}
          value={shift.enabled}
          onValueChange={onToggleEnabled}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: space.md,
  },
  holiday: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
  },
  bandPanel: {
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingTop: space.lg,
    paddingBottom: space.sm,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  rowMain: {
    alignItems: 'center',
    borderRadius: radius.control,
    flex: 1,
    flexDirection: 'row',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
  },
  dot: {
    borderRadius: radius.band,
    height: 12,
    width: 12,
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    alignItems: 'baseline',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  switch: {
    justifyContent: 'center',
    minHeight: 48,
    paddingLeft: space.sm,
  },
});
