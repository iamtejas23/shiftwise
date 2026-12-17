import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/text';
import { radius, space } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  /** Shown before the label, e.g. a shift icon. */
  leading?: ReactNode;
  disabled?: boolean;
  /** Use 'radio' inside a single-choice group, 'checkbox' for multi-select. */
  role?: 'radio' | 'checkbox' | 'button';
  accessibilityLabel?: string;
  tabular?: boolean;
  /** Stretch to share a row equally. */
  grow?: boolean;
};

/** 40dp visual height, 48dp touch target via hitSlop. Selected = ink fill. */
export function Chip({
  label,
  selected = false,
  onPress,
  leading,
  disabled,
  role = 'radio',
  accessibilityLabel,
  tabular,
  grow,
}: ChipProps) {
  const theme = useTheme();
  const state =
    role === 'button' ? { disabled: !!disabled } : { checked: selected, disabled: !!disabled };

  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={state}
      disabled={disabled}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        grow && styles.grow,
        selected
          ? { backgroundColor: theme.color.ink, borderColor: theme.color.ink }
          : { borderColor: theme.color.line },
        pressed && !selected && { backgroundColor: theme.color.pressed },
        pressed && selected && styles.pressedSelected,
        disabled && styles.disabled,
      ]}>
      {leading}
      <Text
        variant="secondary"
        weight="medium"
        tone={selected ? 'onInk' : 'ink'}
        tabular={tabular}
        numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth * 2,
    flexDirection: 'row',
    gap: space.sm,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: space.lg,
  },
  grow: {
    flexGrow: 1,
    flexBasis: 0,
    paddingHorizontal: space.sm,
  },
  pressedSelected: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.4,
  },
});
