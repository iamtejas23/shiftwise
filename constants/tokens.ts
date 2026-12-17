/**
 * Shiftwise design tokens. The single source of colour, type, space, shape and motion.
 * Screens and components read these through `useTheme()`; no raw hex outside this file.
 */
import type { ShiftKind } from '@/types/roster';

export type ColorScheme = 'light' | 'dark';

type Palette = {
  /** Screen ground. */
  bg: string;
  /** Raised surface: sheets, the selected-day band panel. */
  surface: string;
  /** Empty band, hour grid, input fill, inactive chip fill. */
  track: string;
  /** Hairlines and outlines. */
  line: string;
  /** Primary text and primary button fill. */
  ink: string;
  /** Secondary text, inactive icons. */
  inkMuted: string;
  /** Text and icons placed on `ink`. */
  onInk: string;
  /** Pressed-state overlay on neutral surfaces. */
  pressed: string;
  /** Pressed-state overlay on `ink`. */
  pressedOnInk: string;
  /** Destructive text and icons. */
  danger: string;
  /** Sheet backdrop scrim. */
  scrim: string;
};

export type ShiftColorKey =
  | 'morning'
  | 'afternoon'
  | 'evening'
  | 'night'
  | 'teal'
  | 'plum';

const palettes: Record<ColorScheme, Palette> = {
  light: {
    bg: '#F3F5F8',
    surface: '#FFFFFF',
    track: '#E3E7EE',
    line: '#D3D9E3',
    ink: '#14244A',
    inkMuted: '#4D5A73',
    onInk: '#FFFFFF',
    pressed: 'rgba(20, 36, 74, 0.08)',
    pressedOnInk: 'rgba(255, 255, 255, 0.16)',
    danger: '#B3261E',
    scrim: 'rgba(14, 19, 32, 0.45)',
  },
  dark: {
    bg: '#0E1320',
    surface: '#171D2D',
    track: '#252D42',
    line: '#323B55',
    ink: '#E7EBF4',
    inkMuted: '#A2ACC0',
    onInk: '#0E1320',
    pressed: 'rgba(231, 235, 244, 0.10)',
    pressedOnInk: 'rgba(14, 19, 32, 0.18)',
    danger: '#FF8A80',
    scrim: 'rgba(0, 0, 0, 0.6)',
  },
};

/** Shift colours follow the sky. Colour always means a shift. */
const shiftPalettes: Record<ColorScheme, Record<ShiftColorKey, string>> = {
  light: {
    morning: '#AD7A00',
    afternoon: '#2F74C0',
    evening: '#C2456B',
    night: '#4C46B6',
    teal: '#1F8A7E',
    plum: '#8250B8',
  },
  dark: {
    morning: '#E9B949',
    afternoon: '#6AA8EC',
    evening: '#EE86A3',
    night: '#9590F2',
    teal: '#4CC3B5',
    plum: '#BE97EA',
  },
};

/**
 * Stored colours are scheme-independent, so the editor saves the light value of a swatch.
 * Rendering maps both these and the legacy defaults onto the active scheme.
 */
export const SHIFT_SWATCH_KEYS: ShiftColorKey[] = [
  'morning',
  'afternoon',
  'evening',
  'night',
  'teal',
  'plum',
];

export const SHIFT_KIND_COLOR_KEY: Record<ShiftKind, ShiftColorKey> = {
  morning: 'morning',
  afternoon: 'afternoon',
  evening: 'evening',
  night: 'night',
  custom: 'plum',
};

/** Legacy palette (pre-redesign) → new colour role. Used for custom shifts only. */
export const LEGACY_COLOR_MAP: Record<string, ShiftColorKey> = {
  '#F17855': 'evening',
  '#3D927B': 'teal',
  '#5B7FD6': 'afternoon',
  '#D48734': 'morning',
  '#9B6BCC': 'plum',
  '#C45C8A': 'evening',
};

export const fontFamilies = {
  regular: 'Barlow-Regular',
  medium: 'Barlow-Medium',
  semibold: 'Barlow-SemiBold',
} as const;

/** Six sizes, nothing under 12. */
export const typeScale = {
  label: { fontSize: 12, lineHeight: 16 },
  secondary: { fontSize: 14, lineHeight: 20 },
  body: { fontSize: 16, lineHeight: 22 },
  title: { fontSize: 20, lineHeight: 26 },
  display: { fontSize: 32, lineHeight: 38 },
  hero: { fontSize: 64, lineHeight: 72 },
} as const;

export type TypeVariant = keyof typeof typeScale;

/** Display sizes stop growing past this multiplier so a 360dp screen still fits them. */
export const maxFontScale: Record<TypeVariant, number | undefined> = {
  label: undefined,
  secondary: undefined,
  body: undefined,
  title: 1.6,
  display: 1.3,
  hero: 1.2,
};

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Three radii, by role. */
export const radius = {
  /** Time bands and calendar bars. */
  band: 4,
  /** Buttons, chips, inputs, day cells. */
  control: 12,
  /** Sheet top corners. */
  sheet: 28,
} as const;

export const touch = {
  /** Minimum target in dp. */
  min: 48,
} as const;

export const motion = {
  fast: 150,
  base: 200,
  slow: 250,
} as const;

export type Theme = {
  scheme: ColorScheme;
  color: Palette;
  shift: Record<ShiftColorKey, string>;
};

export function getTheme(scheme: ColorScheme): Theme {
  return { scheme, color: palettes[scheme], shift: shiftPalettes[scheme] };
}

/** The stored (light) value for a swatch, used when the user picks a colour. */
export function storedSwatchColor(key: ShiftColorKey) {
  return shiftPalettes.light[key];
}

/** Find which swatch a stored colour belongs to, if any (new or legacy palette). */
export function swatchKeyForStoredColor(color: string): ShiftColorKey | null {
  const upper = color.trim().toUpperCase();
  for (const key of Object.keys(shiftPalettes.light) as ShiftColorKey[]) {
    if (shiftPalettes.light[key].toUpperCase() === upper) {
      return key;
    }
  }
  return LEGACY_COLOR_MAP[upper] ?? null;
}
