import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { space, touch } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';

type ListRowProps = {
  title: string;
  /** Second line, muted. */
  subtitle?: string;
  /** Short value shown at the trailing edge (before a chevron). */
  value?: string;
  icon?: IconName;
  /** Custom leading element (e.g. a shift dot or festival art). Overrides `icon`. */
  leading?: ReactNode;
  onPress?: () => void;
  /** Show a chevron: the row opens something. */
  chevron?: boolean;
  /** Custom trailing element. */
  trailing?: ReactNode;
  destructive?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  titleTabular?: boolean;
};

export function ListRow({
  title,
  subtitle,
  value,
  icon,
  leading,
  onPress,
  chevron,
  trailing,
  destructive,
  disabled,
  accessibilityLabel,
  accessibilityHint,
  titleTabular,
}: ListRowProps) {
  const theme = useTheme();
  const tint = destructive ? theme.color.danger : theme.color.ink;

  const content = (
    <>
      {leading ?? (icon ? <Icon name={icon} color={destructive ? tint : theme.color.inkMuted} /> : null)}
      <View style={styles.copy}>
        <Text tone={destructive ? 'danger' : 'ink'} weight="medium" tabular={titleTabular}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="secondary" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="secondary" tone="muted" style={styles.value} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {trailing}
      {chevron ? <Icon name="chevron-forward-outline" color={theme.color.inkMuted} size={20} /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View accessible={!trailing} accessibilityLabel={accessibilityLabel} style={styles.row}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, subtitle, value].filter(Boolean).join(', ')}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: theme.color.pressed },
        disabled && styles.disabled,
      ]}>
      {content}
    </Pressable>
  );
}

type SwitchRowProps = {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  icon?: IconName;
  disabled?: boolean;
};

/** The whole row toggles; the switch is the visible state. */
export function SwitchRow({ title, subtitle, value, onValueChange, icon, disabled }: SwitchRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: theme.color.pressed },
        disabled && styles.disabled,
      ]}>
      {icon ? <Icon name={icon} color={theme.color.inkMuted} /> : null}
      <View style={styles.copy}>
        <Text weight="medium">{title}</Text>
        {subtitle ? (
          <Text variant="secondary" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <ThemedSwitch value={value} onValueChange={onValueChange} disabled={disabled} hidden />
    </Pressable>
  );
}

export function ThemedSwitch({
  value,
  onValueChange,
  disabled,
  hidden,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  /** Hide from assistive tech when a parent row already exposes the switch. */
  hidden?: boolean;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  return (
    <Switch
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      disabled={disabled}
      onValueChange={onValueChange}
      thumbColor={value ? theme.color.onInk : theme.color.surface}
      trackColor={{ false: theme.color.line, true: theme.color.ink }}
      value={value}
    />
  );
}

/** A titled group of rows. Groups are separated by space, not boxes. */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {title ? (
        <Text accessibilityRole="header" variant="secondary" weight="semibold" tone="muted" style={styles.groupTitle}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.lg,
    minHeight: 56,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  copy: {
    flex: 1,
    gap: 2,
    minHeight: touch.min - space.sm * 2,
    justifyContent: 'center',
  },
  value: {
    maxWidth: '45%',
  },
  disabled: {
    opacity: 0.4,
  },
  group: {
    gap: space.xs,
    // Bleed by the row padding so row text aligns with the surrounding content edge.
    marginHorizontal: -space.lg,
  },
  groupTitle: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
});
