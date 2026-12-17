import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { radius, space, touch } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';

type Variant = 'primary' | 'secondary' | 'text' | 'danger';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  /** Spoken label when it should differ from the visible one. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  size?: 'regular' | 'large';
  style?: StyleProp<ViewStyle>;
};

/**
 * Primary is ink-filled (colour is reserved for shifts). Secondary is outlined.
 * Text is for low-emphasis actions. Every variant meets the 48dp target and shows a pressed state.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  accessibilityLabel,
  accessibilityHint,
  size = 'regular',
  style,
}: ButtonProps) {
  const theme = useTheme();
  const inactive = disabled || loading;
  const isPrimary = variant === 'primary';
  const fg = isPrimary
    ? theme.color.onInk
    : variant === 'danger'
      ? theme.color.danger
      : theme.color.ink;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={[
        styles.base,
        size === 'large' && styles.large,
        isPrimary && { backgroundColor: theme.color.ink },
        variant === 'secondary' && {
          borderColor: theme.color.line,
          borderWidth: StyleSheet.hairlineWidth * 2,
        },
        variant === 'text' || variant === 'danger' ? styles.textVariant : null,
        inactive && styles.inactive,
        style,
      ]}>
      {({ pressed }) => (
        <>
          {pressed ? (
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                styles.overlay,
                { backgroundColor: isPrimary ? theme.color.pressedOnInk : theme.color.pressed },
              ]}
            />
          ) : null}
          {loading ? (
            <ActivityIndicator color={fg} />
          ) : icon ? (
            <Icon name={icon} color={fg} size={20} />
          ) : null}
          <Text
            variant={size === 'large' ? 'title' : 'body'}
            weight="semibold"
            style={{ color: fg }}
            numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    borderRadius: radius.control,
    flexDirection: 'row',
    gap: space.sm,
    justifyContent: 'center',
    minHeight: touch.min,
    overflow: 'hidden',
    paddingHorizontal: space.xl,
  },
  large: {
    minHeight: 64,
  },
  textVariant: {
    paddingHorizontal: space.lg,
  },
  overlay: {
    borderRadius: radius.control,
  },
  inactive: {
    opacity: 0.4,
  },
});
