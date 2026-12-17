import { useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { DatePickerSheet } from '@/components/roster/date-picker-sheet';
import { TimePickerSheet } from '@/components/roster/time-picker-sheet';
import { WeekdaySelector } from '@/components/roster/weekday-selector';
import { Button } from '@/components/ui/button';
import { ShiftKindIcon } from '@/components/ui/shift-icon';
import { Chip } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { ListGroup, ListRow, SwitchRow } from '@/components/ui/list-row';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { TimeBand } from '@/components/ui/time-band';
import { NOTIFY_BEFORE_OPTIONS } from '@/constants/roster';
import { SHIFT_EMOJI_OPTIONS, SHIFT_KIND_ORDER, SHIFT_KIND_PRESETS, getShiftKindPreset } from '@/constants/shift-style';
import {
  SHIFT_KIND_COLOR_KEY,
  SHIFT_SWATCH_KEYS,
  fontFamilies,
  motion,
  radius,
  space,
  storedSwatchColor,
  swatchKeyForStoredColor,
  typeScale,
} from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';
import { compareDateKeys, formatShortDate } from '@/lib/roster-dates';
import { MAX_SHIFT_RANGE_DAYS, addDaysToDateKey } from '@/lib/roster-shift-dates';
import { countDaysInShiftRange } from '@/lib/roster-weekdays';
import {
  MINUTES_PER_DAY,
  resolveShiftColor,
  shiftDurationLabel,
  shiftSpan,
  userChosenEmoji,
} from '@/lib/shift-display';
import { applyShiftKindPreset, applyStartTimeAutoStyle } from '@/lib/shift-style';
import type { RosterShift, ShiftKind } from '@/types/roster';

type ShiftEditorModalProps = {
  onClose: () => void;
  onDelete?: () => void;
  onSave: (patch: Partial<RosterShift>) => void;
  shift: RosterShift;
  visible: boolean;
};

const DEFAULT_EMOJIS = new Set(SHIFT_KIND_PRESETS.map((preset) => preset.emoji));
const ICON_OPTIONS = SHIFT_EMOJI_OPTIONS.filter((emoji) => !DEFAULT_EMOJIS.has(emoji));

const QUICK_RANGES = [
  { label: '1 day', days: 0 },
  { label: '1 week', days: 6 },
  { label: '2 weeks', days: 13 },
  { label: '1 month', days: 29 },
];

function SectionTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" variant="secondary" weight="semibold" tone="muted">
      {children}
    </Text>
  );
}

export function ShiftEditorModal({ onClose, onDelete, onSave, shift, visible }: ShiftEditorModalProps) {
  const theme = useTheme();
  const [datePicker, setDatePicker] = useState<'from' | 'until' | null>(null);
  const [timePicker, setTimePicker] = useState<'start' | 'end' | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  const color = resolveShiftColor(shift, theme);
  const span = shiftSpan(shift);
  const dayCount = countDaysInShiftRange(shift);
  const chosenEmoji = userChosenEmoji(shift);
  const kindColorKey = SHIFT_KIND_COLOR_KEY[shift.kind];
  const storedUpper = shift.color.trim().toUpperCase();
  const isNewSwatch = SHIFT_SWATCH_KEYS.some(
    (key) => storedSwatchColor(key).toUpperCase() === storedUpper
  );
  // Legacy defaults on a standard type follow the type, which is what "Match type" means.
  const isAutoColor =
    !storedUpper ||
    (!isNewSwatch &&
      (shift.kind !== 'custom' ||
        storedUpper === getShiftKindPreset('custom').color.toUpperCase()));
  const storedSwatch = isAutoColor ? null : swatchKeyForStoredColor(shift.color);

  const segments = span
    ? [
        {
          key: 'day',
          start: span.start,
          end: Math.min(span.end, MINUTES_PER_DAY),
          color,
          intoNextDay: span.crossesMidnight,
        },
        ...(span.crossesMidnight
          ? [{ key: 'next', start: 0, end: span.end - MINUTES_PER_DAY, color, fromPreviousDay: true }]
          : []),
      ]
    : [];

  function applyKind(kind: ShiftKind) {
    onSave(applyShiftKindPreset(kind, shift));
  }

  function confirmDelete() {
    if (!onDelete) {
      return;
    }
    Alert.alert('Remove this shift?', `${shift.name}, ${shift.startTime}–${shift.endTime}. This can't be undone.`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: onDelete },
    ]);
  }

  const inputStyle = [
    styles.input,
    { backgroundColor: theme.color.track, color: theme.color.ink },
  ];

  return (
    <Sheet
      visible={visible}
      title={shift.name}
      onClose={onClose}
      footer={
        <>
          {onDelete ? (
            <Button label="Remove" variant="danger" icon="trash-outline" onPress={confirmDelete} />
          ) : null}
          <View style={styles.spacer} />
          <Button label="Done" onPress={onClose} />
        </>
      }>
      {/* 1. Type */}
      <View style={styles.section}>
        <SectionTitle>Type</SectionTitle>
        <View accessibilityRole="radiogroup" style={styles.wrapRow}>
          {SHIFT_KIND_ORDER.map((kind) => (
            <Chip
              key={kind}
              label={getShiftKindPreset(kind).label}
              leading={
                <ShiftKindIcon
                  kind={kind}
                  size={20}
                  color={shift.kind === kind ? theme.color.onInk : theme.shift[SHIFT_KIND_COLOR_KEY[kind]]}
                />
              }
              selected={shift.kind === kind}
              onPress={() => applyKind(kind)}
            />
          ))}
        </View>
      </View>

      {/* 2. Time */}
      <View style={styles.section}>
        <SectionTitle>Time</SectionTitle>
        <View style={styles.timeRow}>
          <TimeField label="Starts" value={shift.startTime} onPress={() => setTimePicker('start')} />
          <TimeField
            label="Ends"
            value={shift.endTime}
            note={span?.crossesMidnight ? 'next day' : undefined}
            onPress={() => setTimePicker('end')}
          />
        </View>
        <TimeBand segments={segments} height={12} showHours />
        <Text variant="secondary" tone="muted">
          {shiftDurationLabel(shift)}
          {span?.crossesMidnight ? ' · crosses midnight' : ''}
        </Text>
      </View>

      {/* 3. Dates */}
      <View style={styles.section}>
        <SectionTitle>Dates</SectionTitle>
        <ListGroup>
          <ListRow title="From" value={formatShortDate(shift.date)} chevron onPress={() => setDatePicker('from')} />
          <ListRow title="Until" value={formatShortDate(shift.endDate)} chevron onPress={() => setDatePicker('until')} />
        </ListGroup>
        <View accessibilityRole="radiogroup" style={styles.wrapRow}>
          {QUICK_RANGES.map((range) => {
            const endDate = addDaysToDateKey(shift.date, range.days);
            return (
              <Chip
                key={range.label}
                label={range.label}
                selected={shift.endDate === endDate}
                onPress={() => onSave({ endDate })}
              />
            );
          })}
        </View>
        <Text variant="secondary" tone="muted">
          {dayCount} day{dayCount === 1 ? '' : 's'} · up to {MAX_SHIFT_RANGE_DAYS} days per shift
        </Text>
      </View>

      {/* 4. Repeat days */}
      <View style={styles.section}>
        <SectionTitle>Repeat on</SectionTitle>
        <WeekdaySelector weekdays={shift.weekdays} onChange={(weekdays) => onSave({ weekdays })} />
      </View>

      {/* 5. Reminders */}
      <View style={styles.section}>
        <SectionTitle>Reminders</SectionTitle>
        <ListGroup>
          <SwitchRow
            title="Before it starts"
            value={shift.notifyAtStart}
            onValueChange={(notifyAtStart) => onSave({ notifyAtStart })}
          />
        </ListGroup>
        {shift.notifyAtStart ? (
          <View accessibilityRole="radiogroup" style={styles.wrapRow}>
            {NOTIFY_BEFORE_OPTIONS.map((minutes) => (
              <Chip
                key={minutes}
                label={minutes === 0 ? 'At start' : `${minutes} min`}
                selected={shift.notifyMinutesBefore === minutes}
                onPress={() => onSave({ notifyMinutesBefore: minutes })}
              />
            ))}
          </View>
        ) : null}
        <ListGroup>
          <SwitchRow
            title="Before it ends"
            subtitle="5 minutes before"
            value={shift.notifyAtEnd}
            onValueChange={(notifyAtEnd) => onSave({ notifyAtEnd })}
          />
        </ListGroup>
      </View>

      {/* More */}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: moreOpen }}
        onPress={() => setMoreOpen((open) => !open)}
        style={({ pressed }) => [
          styles.more,
          { borderTopColor: theme.color.line },
          pressed && { backgroundColor: theme.color.pressed },
        ]}>
        <Text weight="semibold" style={styles.moreLabel}>
          More
        </Text>
        <Text variant="secondary" tone="muted" numberOfLines={1} style={styles.moreSummary}>
          Name, notes, icon, colour
        </Text>
        <View style={{ transform: [{ rotate: moreOpen ? '180deg' : '0deg' }] }}>
          <Icon name="chevron-down-outline" color={theme.color.inkMuted} size={20} />
        </View>
      </Pressable>

      {moreOpen ? (
        <Animated.View
          entering={FadeIn.duration(motion.base).reduceMotion(ReduceMotion.System)}
          style={styles.moreBody}>
          <View style={styles.section}>
            <Text nativeID="shift-name-label" variant="secondary" weight="semibold" tone="muted">
              Name
            </Text>
            <TextInput
              accessibilityLabel="Shift name"
              accessibilityLabelledBy="shift-name-label"
              autoCapitalize="sentences"
              maxLength={60}
              onChangeText={(name) => onSave({ name })}
              placeholder="Morning shift"
              placeholderTextColor={theme.color.inkMuted}
              selectionColor={theme.color.ink}
              style={inputStyle}
              value={shift.name}
            />
          </View>

          <View style={styles.section}>
            <Text nativeID="shift-notes-label" variant="secondary" weight="semibold" tone="muted">
              Notes
            </Text>
            <TextInput
              accessibilityLabel="Notes"
              accessibilityLabelledBy="shift-notes-label"
              multiline
              onChangeText={(notes) => onSave({ notes })}
              placeholder="Ward B, relief at 14:00…"
              placeholderTextColor={theme.color.inkMuted}
              selectionColor={theme.color.ink}
              style={[inputStyle, styles.notes]}
              textAlignVertical="top"
              value={shift.notes}
            />
          </View>

          <View style={styles.section}>
            <SectionTitle>Icon</SectionTitle>
            <View accessibilityRole="radiogroup" style={styles.wrapRow}>
              <Chip
                label="Type icon"
                leading={
                  <ShiftKindIcon kind={shift.kind} size={20} color={!chosenEmoji ? theme.color.onInk : color} />
                }
                selected={!chosenEmoji}
                onPress={() => onSave({ emoji: getShiftKindPreset(shift.kind).emoji })}
              />
              {ICON_OPTIONS.map((emoji) => (
                <Chip key={emoji} label={emoji} selected={chosenEmoji === emoji} onPress={() => onSave({ emoji })} />
              ))}
            </View>
            <TextInput
              accessibilityLabel="Type any emoji"
              maxLength={8}
              onChangeText={(emoji) =>
                onSave({ emoji: emoji.trim() ? emoji : getShiftKindPreset(shift.kind).emoji })
              }
              placeholder="Or type any emoji"
              placeholderTextColor={theme.color.inkMuted}
              selectionColor={theme.color.ink}
              style={inputStyle}
              value={chosenEmoji ?? ''}
            />
          </View>

          <View style={styles.section}>
            <SectionTitle>Colour</SectionTitle>
            <View accessibilityRole="radiogroup" style={styles.wrapRow}>
              <Chip
                label="Match type"
                leading={
                  <ShiftKindIcon
                    kind={shift.kind}
                    size={20}
                    color={isAutoColor ? theme.color.onInk : theme.shift[kindColorKey]}
                  />
                }
                selected={isAutoColor}
                onPress={() => onSave({ color: getShiftKindPreset(shift.kind).color })}
              />
              {SHIFT_SWATCH_KEYS.map((key) => (
                <Pressable
                  key={key}
                  accessibilityLabel={`Colour: ${key}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: storedSwatch === key }}
                  hitSlop={4}
                  onPress={() => onSave({ color: storedSwatchColor(key) })}
                  style={({ pressed }) => [
                    styles.swatch,
                    { borderColor: storedSwatch === key ? theme.color.ink : 'transparent' },
                    pressed && { opacity: 0.7 },
                  ]}>
                  <View style={[styles.swatchFill, { backgroundColor: theme.shift[key] }]} />
                </Pressable>
              ))}
            </View>
          </View>
        </Animated.View>
      ) : null}

      <DatePickerSheet
        visible={datePicker !== null}
        title={datePicker === 'from' ? 'From' : 'Until'}
        value={datePicker === 'from' ? shift.date : shift.endDate}
        onClose={() => setDatePicker(null)}
        onConfirm={(dateKey) => {
          if (datePicker === 'from') {
            const patch: Partial<RosterShift> = { date: dateKey };
            if (compareDateKeys(dateKey, shift.endDate) > 0) {
              patch.endDate = dateKey;
            }
            onSave(patch);
          } else {
            onSave({ endDate: dateKey });
          }
          setDatePicker(null);
        }}
      />

      <TimePickerSheet
        visible={timePicker !== null}
        title={timePicker === 'start' ? 'Starts' : 'Ends'}
        editing={timePicker ?? 'start'}
        value={timePicker === 'end' ? shift.endTime : shift.startTime}
        pairedTime={timePicker === 'end' ? shift.startTime : shift.endTime}
        color={color}
        onClose={() => setTimePicker(null)}
        onConfirm={(time) => {
          if (timePicker === 'start') {
            onSave({ startTime: time, ...applyStartTimeAutoStyle(time, shift) });
          } else {
            onSave({ endTime: time });
          }
          setTimePicker(null);
        }}
      />
    </Sheet>
  );
}

function TimeField({
  label,
  value,
  note,
  onPress,
}: {
  label: string;
  value: string;
  note?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityHint="Opens the time picker"
      accessibilityLabel={`${label} ${value}${note ? `, ${note}` : ''}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.timeField,
        { borderColor: theme.color.line },
        pressed && { backgroundColor: theme.color.pressed },
      ]}>
      <Text variant="secondary" tone="muted">
        {label}
        {note ? ` · ${note}` : ''}
      </Text>
      <Text variant="display" tabular>
        {value}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  spacer: {
    flex: 1,
  },
  section: {
    gap: space.sm,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  timeRow: {
    flexDirection: 'row',
    gap: space.md,
  },
  timeField: {
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth * 2,
    flex: 1,
    gap: 2,
    minHeight: 72,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  input: {
    ...typeScale.body,
    borderRadius: radius.control,
    fontFamily: fontFamilies.regular,
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  notes: {
    minHeight: 88,
  },
  more: {
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: space.md,
    minHeight: 56,
  },
  moreLabel: {
    flexShrink: 0,
  },
  moreSummary: {
    flex: 1,
  },
  moreBody: {
    gap: space.xl,
  },
  swatch: {
    alignItems: 'center',
    borderRadius: radius.control,
    borderWidth: 2,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  swatchFill: {
    borderRadius: radius.band,
    height: 28,
    width: 28,
  },
});
