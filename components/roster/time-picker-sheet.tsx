import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { TimeBand } from '@/components/ui/time-band';
import { space } from '@/constants/tokens';
import { minutesToTime, shiftSpan, timeToMinutes, MINUTES_PER_DAY } from '@/lib/shift-display';

type TimePickerSheetProps = {
  visible: boolean;
  title: string;
  value: string;
  onClose: () => void;
  onConfirm: (time: string) => void;
  /** The other end of the shift, so the preview band shows the whole shift as it will be. */
  pairedTime: string;
  editing: 'start' | 'end';
  color: string;
};

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const MINUTE_STEPS = Array.from({ length: 12 }, (_, index) => index * 5);

function TimePickerBody({
  title,
  value,
  onClose,
  onConfirm,
  pairedTime,
  editing,
  color,
}: Omit<TimePickerSheetProps, 'visible'>) {
  const initial = timeToMinutes(value) ?? 9 * 60;
  const [hour, setHour] = useState(Math.floor(initial / 60));
  const [minute, setMinute] = useState(initial % 60);
  const draft = minutesToTime(hour * 60 + minute);

  const minuteOptions = MINUTE_STEPS.includes(minute)
    ? MINUTE_STEPS
    : [...MINUTE_STEPS, minute].sort((a, b) => a - b);

  const span = shiftSpan(
    editing === 'start'
      ? { startTime: draft, endTime: pairedTime }
      : { startTime: pairedTime, endTime: draft }
  );
  const segments = span
    ? [
        {
          key: 'today',
          start: span.start,
          end: Math.min(span.end, MINUTES_PER_DAY),
          color,
          intoNextDay: span.crossesMidnight,
        },
        ...(span.crossesMidnight
          ? [
              {
                key: 'spill',
                start: 0,
                end: span.end - MINUTES_PER_DAY,
                color,
                fromPreviousDay: true,
              },
            ]
          : []),
      ]
    : [];
  const hoursLong = span ? (span.end - span.start) / 60 : 0;

  return (
    <Sheet
      visible
      title={title}
      onClose={onClose}
      footer={
        <>
          <View style={styles.spacer} />
          <Button label={`Set ${draft}`} onPress={() => onConfirm(draft)} />
        </>
      }>
      <View style={styles.preview}>
        <Text variant="display" tabular accessibilityLiveRegion="polite">
          {draft}
        </Text>
        <TimeBand segments={segments} height={12} showHours />
        <Text variant="secondary" tone="muted">
          {span
            ? `${editing === 'start' ? draft : pairedTime} – ${editing === 'end' ? draft : pairedTime} · ${
                Number.isInteger(hoursLong) ? hoursLong : hoursLong.toFixed(1)
              } h${span.crossesMidnight ? ', ends next day' : ''}`
            : ''}
        </Text>
      </View>

      <View style={styles.group}>
        <Text variant="secondary" weight="semibold" tone="muted" accessibilityRole="header">
          Hour
        </Text>
        <View accessibilityRole="radiogroup" style={styles.grid}>
          {HOURS.map((h) => (
            <View key={h} style={styles.cellHour}>
              <Chip
                grow
                tabular
                label={String(h).padStart(2, '0')}
                accessibilityLabel={`${h} hours`}
                selected={h === hour}
                onPress={() => setHour(h)}
              />
            </View>
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <Text variant="secondary" weight="semibold" tone="muted" accessibilityRole="header">
          Minute
        </Text>
        <View accessibilityRole="radiogroup" style={styles.grid}>
          {minuteOptions.map((m) => (
            <View key={m} style={styles.cellHour}>
              <Chip
                grow
                tabular
                label={String(m).padStart(2, '0')}
                accessibilityLabel={`${m} minutes`}
                selected={m === minute}
                onPress={() => setMinute(m)}
              />
            </View>
          ))}
        </View>
      </View>
    </Sheet>
  );
}

export function TimePickerSheet({ visible, ...rest }: TimePickerSheetProps) {
  if (!visible) {
    return null;
  }
  return <TimePickerBody key={`${rest.editing}-${rest.value}`} {...rest} />;
}

const styles = StyleSheet.create({
  spacer: {
    flex: 1,
  },
  preview: {
    gap: space.sm,
  },
  group: {
    gap: space.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -space.xs,
    rowGap: space.sm,
  },
  cellHour: {
    flexDirection: 'row',
    paddingHorizontal: space.xs,
    width: `${100 / 6}%`,
  },
});
