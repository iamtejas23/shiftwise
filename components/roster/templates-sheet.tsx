import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { DatePickerSheet } from '@/components/roster/date-picker-sheet';
import { WeekdaySelector } from '@/components/roster/weekday-selector';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Sheet } from '@/components/ui/sheet';
import { ShiftKindIcon } from '@/components/ui/shift-icon';
import { Text } from '@/components/ui/text';
import { TimeBand } from '@/components/ui/time-band';
import { SHIFT_TEMPLATES, SHIFT_TEMPLATE_WEEKS, type ShiftTemplateId } from '@/constants/shift-templates';
import { space } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';
import {
  countWorkingDaysInTemplateRange,
  getTemplateRangeEndDateKey,
  normalizeWeekOffDays,
} from '@/lib/generate-shift-template';
import { formatShortDate } from '@/lib/roster-dates';
import { WEEKDAY_PRESET_WEEKEND } from '@/lib/roster-weekdays';
import { MINUTES_PER_DAY, resolveShiftColor, shiftSpan } from '@/lib/shift-display';
import type { Weekday } from '@/types/roster';

type TemplatesSheetProps = {
  visible: boolean;
  initialStartDateKey: string;
  onClose: () => void;
  onApplyOne: (templateId: ShiftTemplateId, startDateKey: string, weekOffDays: Weekday[]) => Promise<void>;
  onApplyAll: (startDateKey: string, weekOffDays: Weekday[]) => Promise<void>;
};

function TemplatesBody({
  initialStartDateKey,
  onClose,
  onApplyOne,
  onApplyAll,
}: Omit<TemplatesSheetProps, 'visible'>) {
  const theme = useTheme();
  const [startDateKey, setStartDateKey] = useState(initialStartDateKey);
  const [offMode, setOffMode] = useState<'weekend' | 'custom'>('weekend');
  const [weekOffDays, setWeekOffDays] = useState<Weekday[]>(WEEKDAY_PRESET_WEEKEND);
  const [pickingDate, setPickingDate] = useState(false);
  const [busy, setBusy] = useState<ShiftTemplateId | 'all' | null>(null);

  const endDateKey = getTemplateRangeEndDateKey(startDateKey);
  const workingDays = countWorkingDaysInTemplateRange(startDateKey, weekOffDays);
  const rangeLabel = `${formatShortDate(startDateKey)} – ${formatShortDate(endDateKey)}`;

  function confirmThen(label: string, action: () => Promise<void>, key: ShiftTemplateId | 'all') {
    Alert.alert(
      'Replace shifts?',
      `${label} will replace any shifts between ${rangeLabel}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Replace',
          style: 'destructive',
          onPress: () => {
            setBusy(key);
            void action().finally(() => {
              setBusy(null);
              onClose();
            });
          },
        },
      ]
    );
  }

  return (
    <Sheet visible title="2-week templates" onClose={onClose}>
      <View style={styles.block}>
        <ListGroup>
          <ListRow
            title="Starts"
            value={formatShortDate(startDateKey)}
            chevron
            onPress={() => setPickingDate(true)}
            accessibilityLabel={`Starts ${formatShortDate(startDateKey)}. Change date`}
          />
        </ListGroup>
        <Text variant="secondary" tone="muted">
          {SHIFT_TEMPLATE_WEEKS} weeks · {rangeLabel} · {workingDays} work days
        </Text>
      </View>

      <View style={styles.block}>
        <Text variant="secondary" weight="semibold" tone="muted" accessibilityRole="header">
          Days off
        </Text>
        <View accessibilityRole="radiogroup" style={styles.row}>
          <Chip
            grow
            label="Sat & Sun"
            selected={offMode === 'weekend'}
            onPress={() => {
              setOffMode('weekend');
              setWeekOffDays(WEEKDAY_PRESET_WEEKEND);
            }}
          />
          <Chip grow label="Choose days" selected={offMode === 'custom'} onPress={() => setOffMode('custom')} />
        </View>
        {offMode === 'custom' ? (
          <WeekdaySelector
            mode="off"
            showPresets={false}
            weekdays={weekOffDays}
            onChange={(days) => setWeekOffDays(normalizeWeekOffDays(days))}
          />
        ) : null}
      </View>

      <View style={styles.block}>
        <Text variant="secondary" weight="semibold" tone="muted" accessibilityRole="header">
          One pattern
        </Text>
        {SHIFT_TEMPLATES.map((template) => {
          const span = shiftSpan(template);
          const color = resolveShiftColor({ color: template.color, kind: template.kind }, theme);
          const segments = span
            ? [
                {
                  key: 'a',
                  start: span.start,
                  end: Math.min(span.end, MINUTES_PER_DAY),
                  color,
                  intoNextDay: span.crossesMidnight,
                },
                ...(span.crossesMidnight
                  ? [{ key: 'b', start: 0, end: span.end - MINUTES_PER_DAY, color, fromPreviousDay: true }]
                  : []),
              ]
            : [];
          return (
            <View key={template.id} style={styles.templateRow}>
              <View style={styles.templateCopy}>
                <View style={styles.templateName}>
                  <ShiftKindIcon kind={template.kind} color={color} size={20} />
                  <Text weight="semibold">{template.label}</Text>
                </View>
                <Text variant="secondary" tone="muted" tabular>
                  {template.startTime} – {template.endTime}
                </Text>
                <TimeBand segments={segments} height={4} />
              </View>
              <Button
                label="Apply"
                variant="secondary"
                accessibilityLabel={`Apply ${template.label} for 2 weeks`}
                loading={busy === template.id}
                disabled={busy !== null}
                onPress={() =>
                  confirmThen(
                    `${template.label} shifts`,
                    () => onApplyOne(template.id, startDateKey, weekOffDays),
                    template.id
                  )
                }
              />
            </View>
          );
        })}
      </View>

      <View style={styles.block}>
        <Text variant="secondary" weight="semibold" tone="muted" accessibilityRole="header">
          Rotation
        </Text>
        <Text tone="muted">Morning, evening, night in turn, one per work day.</Text>
        <Button
          label="Apply rotation"
          loading={busy === 'all'}
          disabled={busy !== null}
          onPress={() =>
            confirmThen('The rotation', () => onApplyAll(startDateKey, weekOffDays), 'all')
          }
        />
      </View>

      <DatePickerSheet
        visible={pickingDate}
        title="Template starts"
        value={startDateKey}
        onClose={() => setPickingDate(false)}
        onConfirm={(dateKey) => {
          setStartDateKey(dateKey);
          setPickingDate(false);
        }}
      />
    </Sheet>
  );
}

export function TemplatesSheet({ visible, ...rest }: TemplatesSheetProps) {
  if (!visible) {
    return null;
  }
  return <TemplatesBody {...rest} />;
}

const styles = StyleSheet.create({
  templateName: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
  },
  block: {
    gap: space.sm,
  },
  row: {
    flexDirection: 'row',
    gap: space.sm,
  },
  templateRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.lg,
    minHeight: 56,
  },
  templateCopy: {
    flex: 1,
    gap: space.xs,
  },
});
