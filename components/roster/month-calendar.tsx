import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FestivalIcon } from '@/components/holidays/festival-icon';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { TimeBand, type BandSegment } from '@/components/ui/time-band';
import { WEEKDAY_HEADERS } from '@/constants/roster';
import { radius, space, touch } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';
import { buildMonthGrid, formatDateKey, formatDayHeading, formatMonthYear } from '@/lib/roster-dates';
import { daySegments, resolveShiftColor } from '@/lib/shift-display';
import type { RosterShift } from '@/types/roster';

type MonthCalendarProps = {
  year: number;
  month: number;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  /** When given, each cell shows a small 24-hour bar of that day's shifts. */
  shifts?: RosterShift[];
  holidayIconsByDate?: Record<string, string[]>;
  holidayNamesByDate?: Record<string, string[]>;
  /** Today's date key from a live clock, so the highlight moves at midnight. */
  todayKey?: string;
};

export function MonthCalendar({
  year,
  month,
  selectedDateKey,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  shifts,
  holidayIconsByDate = {},
  holidayNamesByDate = {},
  todayKey: todayKeyProp,
}: MonthCalendarProps) {
  const theme = useTheme();
  const todayKey = todayKeyProp ?? formatDateKey(new Date());
  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);
  const monthLabel = formatMonthYear(year, month);

  const bandsByDate = useMemo(() => {
    const map: Record<string, BandSegment[]> = {};
    if (!shifts) {
      return map;
    }
    for (const cell of cells) {
      map[cell.dateKey] = daySegments(shifts, cell.dateKey).map((segment, index) => ({
        key: `${segment.shift.id}-${index}`,
        start: segment.start,
        end: segment.end,
        color: resolveShiftColor(segment.shift, theme),
        fromPreviousDay: segment.fromPreviousDay,
        intoNextDay: segment.intoNextDay,
        muted: !segment.shift.enabled,
      }));
    }
    return map;
  }, [cells, shifts, theme]);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text accessibilityRole="header" variant="title" style={styles.monthTitle}>
          {monthLabel}
        </Text>
        <NavButton label="Previous month" icon="chevron-back-outline" onPress={onPrevMonth} />
        <NavButton label="Next month" icon="chevron-forward-outline" onPress={onNextMonth} />
      </View>

      <View style={styles.row} importantForAccessibility="no-hide-descendants">
        {WEEKDAY_HEADERS.map((label) => (
          <Text key={label} variant="label" tone="muted" align="center" style={styles.cell}>
            {label.slice(0, 1)}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell) => {
          const isSelected = cell.dateKey === selectedDateKey;
          const isToday = cell.dateKey === todayKey;
          const bands = bandsByDate[cell.dateKey] ?? [];
          const holidayNames = holidayNamesByDate[cell.dateKey] ?? [];
          const holidayIcon = (holidayIconsByDate[cell.dateKey] ?? []).find(Boolean);
          const shiftCount = bands.filter((band) => !band.fromPreviousDay).length;

          const a11y = [
            formatDayHeading(cell.dateKey),
            isToday ? 'today' : null,
            shifts ? (shiftCount ? `${shiftCount} shift${shiftCount === 1 ? '' : 's'}` : 'no shifts') : null,
            holidayNames.length ? `holiday: ${holidayNames.join(', ')}` : null,
          ]
            .filter(Boolean)
            .join(', ');

          return (
            <Pressable
              key={cell.dateKey}
              accessibilityRole="button"
              accessibilityLabel={a11y}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelectDate(cell.dateKey)}
              style={({ pressed }) => [
                styles.cell,
                styles.day,
                isSelected && { backgroundColor: theme.color.ink },
                !isSelected && pressed && { backgroundColor: theme.color.pressed },
              ]}>
              <View style={styles.dayTop}>
                <Text
                  variant="body"
                  weight={isToday || isSelected ? 'semibold' : 'regular'}
                  tone={isSelected ? 'onInk' : cell.inMonth ? 'ink' : 'muted'}
                  tabular
                  maxFontSizeMultiplier={1.3}
                  style={[
                    isToday && !isSelected && [styles.todayNumber, { borderColor: theme.color.ink }],
                  ]}>
                  {cell.day}
                </Text>
                {holidayIcon ? (
                  <View style={styles.holidayArt}>
                    <FestivalIcon icon={holidayIcon} size={14} />
                  </View>
                ) : holidayNames.length ? (
                  <View
                    style={[
                      styles.holidayMark,
                      { backgroundColor: isSelected ? theme.color.onInk : theme.color.ink },
                    ]}
                  />
                ) : null}
              </View>
              {shifts ? (
                <View
                  style={[
                    styles.bandWrap,
                    isSelected && { backgroundColor: theme.color.surface, borderRadius: radius.band },
                  ]}>
                  <TimeBand segments={bands} height={4} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function NavButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: 'chevron-back-outline' | 'chevron-forward-outline';
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.nav, pressed && { backgroundColor: theme.color.pressed }]}>
      <Icon name={icon} color={theme.color.ink} />
    </Pressable>
  );
}

const CELL = `${100 / 7}%` as const;

const styles = StyleSheet.create({
  wrap: {
    gap: space.sm,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  monthTitle: {
    flex: 1,
  },
  nav: {
    alignItems: 'center',
    borderRadius: radius.control,
    height: touch.min,
    justifyContent: 'center',
    width: touch.min,
  },
  row: {
    flexDirection: 'row',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: space.xs,
  },
  cell: {
    width: CELL,
  },
  day: {
    alignItems: 'center',
    borderRadius: radius.control,
    gap: space.xs,
    justifyContent: 'center',
    minHeight: 52,
    paddingBottom: space.sm,
    paddingHorizontal: space.xs,
    paddingTop: space.xs,
  },
  dayTop: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 28,
    width: '100%',
  },
  todayNumber: {
    borderBottomWidth: 2,
    paddingHorizontal: 2,
  },
  holidayArt: {
    position: 'absolute',
    right: -2,
    top: -2,
  },
  holidayMark: {
    borderRadius: radius.band,
    height: 4,
    position: 'absolute',
    right: 2,
    top: 2,
    width: 4,
  },
  bandWrap: {
    padding: 1,
    width: '100%',
  },
});
