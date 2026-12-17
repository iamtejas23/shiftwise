import { useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { FestivalIcon } from '@/components/holidays/festival-icon';
import { DatePickerSheet } from '@/components/roster/date-picker-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { fontFamilies, radius, space, typeScale } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';
import { formatDayHeading } from '@/lib/roster-dates';
import type { Holiday } from '@/types/holiday';

export const HOLIDAY_PRESETS = [
  { key: 'ganesh', label: 'Ganesh Chaturthi', icon: '🐘' },
  { key: 'diwali', label: 'Diwali', icon: '🪔' },
  { key: 'holi', label: 'Holi', icon: '🎨' },
  { key: 'christmas', label: 'Christmas', icon: '🎄' },
  { key: 'independence', label: 'Independence Day', icon: '🇮🇳' },
  { key: 'republic', label: 'Republic Day', icon: '☸️' },
  { key: 'raksha', label: 'Raksha Bandhan', icon: '🧵' },
  { key: 'eid', label: 'Eid', icon: '🌙' },
  { key: 'navratri', label: 'Navratri', icon: '🪷' },
  { key: 'dussehra', label: 'Dussehra', icon: '🏹' },
  { key: 'onam', label: 'Onam', icon: '🌼' },
  { key: 'pongal', label: 'Pongal', icon: '🍚' },
  { key: 'janmashtami', label: 'Janmashtami', icon: '🦚' },
  { key: 'baisakhi', label: 'Baisakhi', icon: '🌾' },
  { key: 'new-year', label: 'New Year', icon: '🎆' },
  { key: 'family', label: 'Family day', icon: '🏠' },
] as const;

type ArtChoice = 'none' | 'custom' | (typeof HOLIDAY_PRESETS)[number]['key'];

type HolidaySheetProps = {
  visible: boolean;
  /** Existing holiday to edit, or null to add one. */
  holiday: Holiday | null;
  initialDate: string;
  existing: Holiday[];
  saveError: string | null;
  onClose: () => void;
  onSave: (holiday: Holiday) => Promise<boolean>;
  onRemove: (holiday: Holiday) => void;
};

function artChoiceFor(icon: string | undefined): ArtChoice {
  if (!icon) return 'none';
  return HOLIDAY_PRESETS.find((preset) => preset.icon === icon)?.key ?? 'custom';
}

function HolidayBody({
  holiday,
  initialDate,
  existing,
  saveError,
  onClose,
  onSave,
  onRemove,
}: Omit<HolidaySheetProps, 'visible'>) {
  const theme = useTheme();
  const [name, setName] = useState(holiday?.name ?? '');
  const [date, setDate] = useState(holiday?.date ?? initialDate);
  const [art, setArt] = useState<ArtChoice>(artChoiceFor(holiday?.icon));
  const [customIcon, setCustomIcon] = useState(art === 'custom' ? holiday?.icon ?? '' : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickingDate, setPickingDate] = useState(false);

  async function save() {
    const clean = name.trim();
    if (!clean) {
      setError('Add a name.');
      return;
    }
    if (
      existing.some(
        (item) =>
          item.id !== holiday?.id &&
          item.date === date &&
          item.name.toLocaleLowerCase() === clean.toLocaleLowerCase()
      )
    ) {
      setError('This holiday is already on that date.');
      return;
    }
    const icon =
      art === 'none'
        ? undefined
        : art === 'custom'
          ? customIcon.trim() || undefined
          : HOLIDAY_PRESETS.find((preset) => preset.key === art)?.icon;

    setSaving(true);
    try {
      const ok = await onSave({
        id: holiday?.id ?? `holiday-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: clean,
        date,
        icon,
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  }

  function confirmRemove() {
    if (!holiday) return;
    Alert.alert('Remove this holiday?', `${holiday.name}, ${formatDayHeading(holiday.date)}.`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          onRemove(holiday);
          onClose();
        },
      },
    ]);
  }

  const shownError = error ?? saveError;

  return (
    <Sheet
      visible
      title={holiday ? 'Edit holiday' : 'Add holiday'}
      onClose={onClose}
      dismissOnBackdrop={!name.trim() || !!holiday}
      footer={
        <>
          {holiday ? (
            <Button label="Remove" variant="danger" icon="trash-outline" onPress={confirmRemove} />
          ) : null}
          <View style={styles.spacer} />
          <Button label={holiday ? 'Save' : 'Add'} loading={saving} onPress={() => void save()} />
        </>
      }>
      <ListGroup>
        <ListRow title="Date" value={formatDayHeading(date)} chevron onPress={() => setPickingDate(true)} />
      </ListGroup>

      <View style={styles.field}>
        <Text nativeID="holiday-name-label" variant="secondary" weight="semibold" tone="muted">
          Name
        </Text>
        <TextInput
          accessibilityLabel="Holiday name"
          accessibilityLabelledBy="holiday-name-label"
          autoCapitalize="words"
          maxLength={60}
          onChangeText={(value) => {
            setName(value);
            setError(null);
          }}
          onSubmitEditing={() => void save()}
          placeholder="Diwali, Family day…"
          placeholderTextColor={theme.color.inkMuted}
          returnKeyType="done"
          selectionColor={theme.color.ink}
          style={[
            styles.input,
            {
              backgroundColor: theme.color.track,
              borderColor: shownError ? theme.color.danger : 'transparent',
              color: theme.color.ink,
            },
          ]}
          value={name}
        />
        {shownError ? (
          <Text variant="secondary" tone="danger" accessibilityRole="alert">
            {shownError}
          </Text>
        ) : null}
      </View>

      <View style={styles.field}>
        <Text variant="secondary" weight="semibold" tone="muted" accessibilityRole="header">
          Artwork
        </Text>
        <View accessibilityRole="radiogroup" style={styles.grid}>
          <ArtTile
            label="None"
            selected={art === 'none'}
            onPress={() => setArt('none')}
            visual={<Icon name="remove-outline" color={theme.color.inkMuted} />}
          />
          {HOLIDAY_PRESETS.map((preset) => (
            <ArtTile
              key={preset.key}
              label={preset.label}
              selected={art === preset.key}
              onPress={() => {
                setArt(preset.key);
                // Fill the name only when it is empty or still another preset's name.
                if (!name.trim() || HOLIDAY_PRESETS.some((item) => item.label === name.trim())) {
                  setName(preset.label);
                  setError(null);
                }
              }}
              visual={<FestivalIcon icon={preset.icon} size={36} />}
            />
          ))}
          <ArtTile
            label="Emoji"
            selected={art === 'custom'}
            onPress={() => setArt('custom')}
            visual={<Icon name="happy-outline" color={theme.color.inkMuted} />}
          />
        </View>
        {art === 'custom' ? (
          <TextInput
            accessibilityLabel="Emoji or symbol"
            autoCapitalize="none"
            maxLength={8}
            onChangeText={setCustomIcon}
            placeholder="Type or paste an emoji"
            placeholderTextColor={theme.color.inkMuted}
            selectionColor={theme.color.ink}
            style={[styles.input, { backgroundColor: theme.color.track, color: theme.color.ink }]}
            value={customIcon}
          />
        ) : null}
      </View>

      <DatePickerSheet
        visible={pickingDate}
        title="Holiday date"
        value={date}
        onClose={() => setPickingDate(false)}
        onConfirm={(next) => {
          setDate(next);
          setPickingDate(false);
        }}
      />
    </Sheet>
  );
}

function ArtTile({
  label,
  selected,
  onPress,
  visual,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  visual: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.tileCell}>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        onPress={onPress}
        style={({ pressed }) => [
          styles.tile,
          { borderColor: selected ? theme.color.ink : 'transparent' },
          pressed && { backgroundColor: theme.color.pressed },
        ]}>
        <View style={styles.tileArt}>{visual}</View>
        <Text variant="label" align="center" numberOfLines={2}>
          {label}
        </Text>
      </Pressable>
    </View>
  );
}

export function HolidaySheet({ visible, ...rest }: HolidaySheetProps) {
  if (!visible) return null;
  return <HolidayBody key={rest.holiday?.id ?? 'new'} {...rest} />;
}

const styles = StyleSheet.create({
  spacer: {
    flex: 1,
  },
  field: {
    gap: space.sm,
  },
  input: {
    ...typeScale.body,
    borderRadius: radius.control,
    borderWidth: 1.5,
    fontFamily: fontFamilies.regular,
    minHeight: 48,
    paddingHorizontal: space.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -space.xs,
    rowGap: space.xs,
  },
  tileCell: {
    paddingHorizontal: space.xs,
    width: '25%',
  },
  tile: {
    alignItems: 'center',
    borderRadius: radius.control,
    borderWidth: 2,
    gap: space.xs,
    minHeight: 88,
    paddingHorizontal: space.xs,
    paddingVertical: space.sm,
  },
  tileArt: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
  },
});
