import { Pressable, StyleSheet, View } from 'react-native';

import { ShiftIcon } from '@/components/ui/shift-icon';
import { Text } from '@/components/ui/text';
import { TimeBand } from '@/components/ui/time-band';
import { space } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';
import { formatDateKey } from '@/lib/roster-dates';
import {
  daySegments,
  findCurrentOrNextShift,
  formatDuration,
  relativeDayLabel,
  resolveShiftColor,
  shiftKindLabel,
  shiftSpan,
  shortWeekday,
} from '@/lib/shift-display';
import { addDaysToDateKey } from '@/lib/roster-shift-dates';
import type { RosterShift } from '@/types/roster';

type NextShiftProps = {
  shifts: RosterShift[];
  now: Date;
  /** Jump the calendar to the shift's day. */
  onSelectDate: (dateKey: string) => void;
};

/** Answers "when do I work next, and when does it end?" before anything else. */
export function NextShift({ shifts, now, onSelectDate }: NextShiftProps) {
  const theme = useTheme();
  const found = findCurrentOrNextShift(shifts, now);

  if (!found) {
    return (
      <View style={styles.wrap}>
        <Text variant="secondary" tone="muted">
          Next shift
        </Text>
        <Text variant="display">Nothing scheduled</Text>
        <Text tone="muted">Pick a day below and add a shift.</Text>
      </View>
    );
  }

  const { occurrence, isNow } = found;
  const { shift } = occurrence;
  const span = shiftSpan(shift);
  const endsNextDay = !!span?.crossesMidnight;
  const endDay = endsNextDay ? addDaysToDateKey(occurrence.dateKey, 1) : occurrence.dateKey;

  const lead = isNow
    ? `On shift · ${formatDuration(occurrence.endMs - now.getTime())} left`
    : `Next shift · ${relativeDayLabel(occurrence.dateKey, now)}, in ${formatDuration(
        occurrence.startMs - now.getTime()
      )}`;

  // The band shows the day the shift is happening in; "now" is marked when that day is today.
  const bandDay = isNow ? formatDateKey(now) : occurrence.dateKey;
  const segments = daySegments([shift], bandDay).map((segment, index) => ({
    key: `${segment.shift.id}-${index}`,
    start: segment.start,
    end: segment.end,
    color: resolveShiftColor(shift, theme),
    fromPreviousDay: segment.fromPreviousDay,
    intoNextDay: segment.intoNextDay,
  }));
  const nowMinute = bandDay === formatDateKey(now) ? now.getHours() * 60 + now.getMinutes() : null;

  const label = `${lead}. ${shift.startTime} to ${shift.endTime}${
    endsNextDay ? ` ${shortWeekday(endDay)}` : ''
  }. ${shift.name}.`;

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityHint="Shows this day in the calendar"
      accessibilityRole="button"
      onPress={() => onSelectDate(occurrence.dateKey)}
      style={({ pressed }) => [styles.wrap, pressed && styles.pressed]}>
      <Text variant="secondary" tone="muted" weight="medium">
        {lead}
      </Text>
      <View style={styles.timeRow}>
        <Text variant="display" tabular>
          {shift.startTime} – {shift.endTime}
        </Text>
        {endsNextDay ? (
          <Text variant="body" tone="muted" style={styles.nextDay}>
            {shortWeekday(endDay)}
          </Text>
        ) : null}
      </View>
      <View style={styles.nameRow}>
        <ShiftIcon shift={shift} size={20} />
        <Text tone="muted" style={styles.name}>
          {shift.name}
          {shift.name.toLowerCase().includes(shiftKindLabel(shift).toLowerCase())
            ? ''
            : ` · ${shiftKindLabel(shift)}`}
        </Text>
      </View>
      <TimeBand segments={segments} height={12} nowMinute={nowMinute} style={styles.band} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: space.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  timeRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  nameRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
  },
  name: {
    flexShrink: 1,
  },
  nextDay: {
    marginBottom: 2,
  },
  band: {
    marginTop: space.md,
  },
});
