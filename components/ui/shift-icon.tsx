import { Image } from 'expo-image';
import { StyleSheet, Text as NativeText, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { resolveShiftColor, userChosenEmoji } from '@/lib/shift-display';
import type { RosterShift, ShiftKind } from '@/types/roster';

/**
 * One drawn set, in the same outline style as the app's other icons (1.5 stroke on a 24 grid,
 * round ends). Black strokes on transparent, recoloured with `tintColor`.
 */
const SHIFT_ICON_SOURCES: Record<ShiftKind, number> = {
  morning: require('@/assets/icons/shift/morning.svg'),
  afternoon: require('@/assets/icons/shift/afternoon.svg'),
  evening: require('@/assets/icons/shift/evening.svg'),
  night: require('@/assets/icons/shift/night.svg'),
  custom: require('@/assets/icons/shift/custom.svg'),
};

type ShiftKindIconProps = {
  kind: ShiftKind;
  color: string;
  size?: 20 | 24 | 32;
};

/** Sunrise, sun, sunset, moon or clock for a shift type. Decorative: the row or chip carries the label. */
export function ShiftKindIcon({ kind, color, size = 24 }: ShiftKindIconProps) {
  return (
    <Image
      accessible={false}
      contentFit="contain"
      source={SHIFT_ICON_SOURCES[kind]}
      style={{ height: size, width: size }}
      tintColor={color}
      transition={0}
    />
  );
}

type ShiftIconProps = {
  shift: Pick<RosterShift, 'kind' | 'emoji' | 'color' | 'enabled'>;
  size?: 20 | 24 | 32;
  /** Override the colour, e.g. on an ink-filled surface. */
  color?: string;
};

/**
 * The icon for a shift wherever it appears. An emoji the user picked is kept; the old type
 * default emojis are replaced by the drawn icon in the shift's colour. Turned-off shifts are muted.
 */
export function ShiftIcon({ shift, size = 24, color }: ShiftIconProps) {
  const theme = useTheme();
  const emoji = userChosenEmoji(shift);

  if (emoji) {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.emojiBox, { height: size, width: size }, !shift.enabled && styles.off]}>
        <NativeText allowFontScaling={false} style={{ fontSize: size * 0.8, lineHeight: size }}>
          {emoji}
        </NativeText>
      </View>
    );
  }

  const tint = color ?? (shift.enabled ? resolveShiftColor(shift, theme) : theme.color.inkMuted);
  return <ShiftKindIcon kind={shift.kind} color={tint} size={size} />;
}

const styles = StyleSheet.create({
  emojiBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: {
    opacity: 0.6,
  },
});
