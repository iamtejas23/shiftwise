import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { getTheme, type Theme } from '@/constants/tokens';

/** Active theme; follows the system light/dark setting. */
export function useTheme(): Theme {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return useMemo(() => getTheme(scheme), [scheme]);
}
