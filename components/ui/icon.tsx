import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { AppIcon } from '@/components/ui/app-icon';

type IoniconName = ComponentProps<typeof AppIcon>['name'];

/** Outline icon names only: one set, one stroke weight. */
export type IconName = Extract<IoniconName, `${string}-outline`>;

type IconProps = {
  name: IconName;
  color: ColorValue;
  size?: 20 | 24;
};

/** Decorative by default: the pressable that contains it carries the label. */
export function Icon({ name, color, size = 24 }: IconProps) {
  return (
    <AppIcon
      accessibilityElementsHidden
      importantForAccessibility="no"
      name={name}
      color={color as string}
      size={size}
    />
  );
}
