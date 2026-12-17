import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { fontFamilies, maxFontScale, typeScale, type TypeVariant } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';

type Tone = 'ink' | 'muted' | 'onInk' | 'danger';
type Weight = keyof typeof fontFamilies;

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  tone?: Tone;
  weight?: Weight;
  /** Tabular figures, for times and counters. */
  tabular?: boolean;
  align?: TextStyle['textAlign'];
};

const defaultWeight: Record<TypeVariant, Weight> = {
  label: 'medium',
  secondary: 'regular',
  body: 'regular',
  title: 'semibold',
  display: 'semibold',
  hero: 'medium',
};

export function Text({
  variant = 'body',
  tone = 'ink',
  weight,
  tabular,
  align,
  style,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const color =
    tone === 'muted'
      ? theme.color.inkMuted
      : tone === 'onInk'
        ? theme.color.onInk
        : tone === 'danger'
          ? theme.color.danger
          : theme.color.ink;

  return (
    <RNText
      maxFontSizeMultiplier={maxFontScale[variant]}
      {...rest}
      style={[
        typeScale[variant],
        {
          color,
          fontFamily: fontFamilies[weight ?? defaultWeight[variant]],
          textAlign: align,
          fontVariant: tabular ? ['tabular-nums'] : undefined,
        },
        style,
      ]}
    />
  );
}
