import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { WEEKDAY_HEADERS, WEEKDAYS } from '@/constants/roster';
import { space } from '@/constants/tokens';
import {
  ALL_WEEKDAYS,
  WEEKDAY_PRESET_WEEKDAYS,
  WEEKDAY_PRESET_WEEKEND,
  formatWeekdaysSummary,
  normalizeWeekdays,
  toggleWeekdayInList,
} from '@/lib/roster-weekdays';
import type { Weekday } from '@/types/roster';

type WeekdaySelectorProps = {
  weekdays: Weekday[];
  onChange: (weekdays: Weekday[]) => void;
  /** Quick presets: every day, Mon–Fri, Sat–Sun. */
  showPresets?: boolean;
  /**
   * 'repeat' normalises to at least one day (a shift must happen on some day).
   * 'off' allows an empty set (no days off).
   */
  mode?: 'repeat' | 'off';
};

function sameDays(a: Weekday[], b: Weekday[]) {
  return a.length === b.length && a.every((day) => b.includes(day));
}

export function WeekdaySelector({
  weekdays,
  onChange,
  showPresets = true,
  mode = 'repeat',
}: WeekdaySelectorProps) {
  const selected = mode === 'repeat' ? normalizeWeekdays(weekdays) : weekdays;

  function toggle(day: Weekday) {
    if (mode === 'repeat') {
      onChange(toggleWeekdayInList(selected, day));
      return;
    }
    onChange(
      selected.includes(day)
        ? selected.filter((item) => item !== day)
        : [...selected, day].sort((a, b) => a - b)
    );
  }

  const presets = [
    { label: 'Every day', days: ALL_WEEKDAYS },
    { label: 'Mon–Fri', days: WEEKDAY_PRESET_WEEKDAYS },
    { label: 'Sat–Sun', days: WEEKDAY_PRESET_WEEKEND },
  ];

  return (
    <View style={styles.wrap}>
      {showPresets ? (
        <View accessibilityRole="radiogroup" style={styles.row}>
          {presets.map((preset) => (
            <Chip
              key={preset.label}
              grow
              label={preset.label}
              selected={sameDays(selected, preset.days)}
              onPress={() => onChange(preset.days)}
            />
          ))}
        </View>
      ) : null}

      <View style={styles.row}>
        {WEEKDAYS.map((day) => (
          <Chip
            key={day}
            grow
            role="checkbox"
            label={WEEKDAY_HEADERS[day].slice(0, 2)}
            accessibilityLabel={WEEKDAY_HEADERS[day]}
            selected={selected.includes(day)}
            onPress={() => toggle(day)}
          />
        ))}
      </View>

      {mode === 'repeat' ? (
        <Text variant="secondary" tone="muted">
          {formatWeekdaysSummary(selected)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: space.sm,
  },
  row: {
    flexDirection: 'row',
    gap: space.xs,
  },
});
