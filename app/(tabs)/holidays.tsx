import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FestivalIcon } from '@/components/holidays/festival-icon';
import { HolidaySheet } from '@/components/holidays/holiday-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { radius, space, touch } from '@/constants/tokens';
import { useHolidays } from '@/hooks/use-holidays';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { formatDateKey, parseDateKey } from '@/lib/roster-dates';
import type { Holiday } from '@/types/holiday';

const DAY_MS = 86_400_000;

function daysUntil(dateKey: string, todayKey: string) {
  const a = parseDateKey(todayKey);
  const b = parseDateKey(dateKey);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

function whenLabel(days: number) {
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 7) return `In ${days} days`;
  if (days < 60) return `In ${Math.round(days / 7)} week${Math.round(days / 7) === 1 ? '' : 's'}`;
  return `In ${Math.round(days / 30)} months`;
}

function longDate(dateKey: string) {
  const date = parseDateKey(dateKey);
  return date
    ? date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long' })
    : dateKey;
}

export default function HolidaysScreen() {
  const store = useHolidays();
  const now = useNow();
  const todayKey = formatDateKey(now);
  const [year, setYear] = useState(now.getFullYear());
  const [editing, setEditing] = useState<Holiday | 'new' | null>(null);

  const all = useMemo(
    () =>
      [...(store.holidays ?? [])].sort(
        (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name)
      ),
    [store.holidays]
  );
  const upcoming = all.filter((holiday) => holiday.date >= todayKey).slice(0, 4);
  const [next, ...later] = upcoming;

  const byMonth = useMemo(() => {
    const groups: { month: string; items: Holiday[] }[] = [];
    for (const holiday of all.filter((item) => item.date.startsWith(`${year}-`))) {
      const date = parseDateKey(holiday.date);
      const month = date ? date.toLocaleDateString(undefined, { month: 'long' }) : '';
      const group = groups.find((item) => item.month === month);
      if (group) group.items.push(holiday);
      else groups.push({ month, items: [holiday] });
    }
    return groups;
  }, [all, year]);

  return (
    <Screen
      title="Holidays"
      loading={!store.isReady}
      titleAction={<Button label="Add" icon="add-outline" variant="secondary" onPress={() => setEditing('new')} />}>
      {store.error ? (
        <Text variant="secondary" tone="danger" accessibilityRole="alert">
          {store.error}
        </Text>
      ) : null}

      {all.length === 0 ? (
        <View style={styles.empty}>
          <FestivalIcon icon="🪔" size={72} />
          <Text variant="title">No holidays yet</Text>
          <Text tone="muted">Holidays you add show on the roster calendar and on the Break screen on the day.</Text>
          <Button label="Add a holiday" icon="add-outline" onPress={() => setEditing('new')} style={styles.emptyButton} />
        </View>
      ) : (
        <>
          {next ? (
            <Pressable
              accessibilityHint="Opens this holiday"
              accessibilityLabel={`Next holiday: ${next.name}, ${longDate(next.date)}, ${whenLabel(
                daysUntil(next.date, todayKey)
              )}`}
              accessibilityRole="button"
              onPress={() => setEditing(next)}
              style={({ pressed }) => [styles.next, pressed && { opacity: 0.7 }]}>
              {next.icon ? <FestivalIcon icon={next.icon} size={88} /> : null}
              <View style={styles.flex}>
                <Text variant="secondary" weight="medium" tone="muted">
                  {whenLabel(daysUntil(next.date, todayKey))}
                </Text>
                <Text variant="display">{next.name}</Text>
                <Text tone="muted">{longDate(next.date)}</Text>
              </View>
            </Pressable>
          ) : (
            <Text tone="muted">No upcoming holidays.</Text>
          )}

          {later.length ? (
            <View>
              {later.map((holiday) => (
                <HolidayRow
                  key={holiday.id}
                  holiday={holiday}
                  detail={`${longDate(holiday.date)} · ${whenLabel(daysUntil(holiday.date, todayKey))}`}
                  onPress={() => setEditing(holiday)}
                />
              ))}
            </View>
          ) : null}

          <View style={styles.yearSection}>
            <View style={styles.yearHeader}>
              <Text accessibilityRole="header" variant="title" style={styles.flex} tabular>
                {year}
              </Text>
              <YearButton label={`Show ${year - 1}`} icon="chevron-back-outline" onPress={() => setYear(year - 1)} />
              <YearButton label={`Show ${year + 1}`} icon="chevron-forward-outline" onPress={() => setYear(year + 1)} />
            </View>
            {byMonth.length === 0 ? (
              <Text tone="muted">Nothing saved for {year}.</Text>
            ) : (
              byMonth.map((group) => (
                <View key={group.month} style={styles.monthGroup}>
                  <Text variant="secondary" weight="semibold" tone="muted" accessibilityRole="header">
                    {group.month}
                  </Text>
                  {group.items.map((holiday) => (
                    <HolidayRow
                      key={holiday.id}
                      holiday={holiday}
                      past={holiday.date < todayKey}
                      detail={longDate(holiday.date)}
                      onPress={() => setEditing(holiday)}
                    />
                  ))}
                </View>
              ))
            )}
          </View>
        </>
      )}

      <HolidaySheet
        visible={editing !== null}
        holiday={editing === 'new' ? null : editing}
        initialDate={todayKey}
        existing={all}
        saveError={store.error}
        onClose={() => setEditing(null)}
        onSave={store.saveHoliday}
        onRemove={(holiday) => void store.removeHoliday(holiday.id)}
      />
    </Screen>
  );

}

function YearButton({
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
      style={({ pressed }) => [styles.yearButton, pressed && { backgroundColor: theme.color.pressed }]}>
      <Icon name={icon} color={theme.color.ink} />
    </Pressable>
  );
}

function HolidayRow({
  holiday,
  detail,
  past,
  onPress,
}: {
  holiday: Holiday;
  detail: string;
  past?: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.rowBleed}>
      <ListRow
        title={holiday.name}
        subtitle={past ? `${detail} · past` : detail}
        leading={
          <View style={styles.rowArt}>
            {holiday.icon ? <FestivalIcon icon={holiday.icon} size={32} /> : null}
          </View>
        }
        chevron
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  empty: {
    alignItems: 'flex-start',
    gap: space.sm,
    paddingTop: space.xl,
  },
  emptyButton: {
    marginTop: space.md,
  },
  next: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.lg,
  },
  yearSection: {
    gap: space.md,
  },
  yearHeader: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  yearButton: {
    alignItems: 'center',
    borderRadius: radius.control,
    height: touch.min,
    justifyContent: 'center',
    width: touch.min,
  },
  monthGroup: {
    gap: space.xs,
  },
  rowBleed: {
    marginHorizontal: -space.lg,
  },
  rowArt: {
    alignItems: 'center',
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
});
