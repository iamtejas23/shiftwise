/**
 * Render-time helpers for the redesigned UI. Read-only: nothing here mutates or saves roster data.
 */
import { getShiftKindPreset, SHIFT_KIND_PRESETS } from '@/constants/shift-style';
import {
  SHIFT_KIND_COLOR_KEY,
  LEGACY_COLOR_MAP,
  swatchKeyForStoredColor,
  type Theme,
} from '@/constants/tokens';
import { formatDateKey, parseDateKey } from '@/lib/roster-dates';
import { addDaysToDateKey } from '@/lib/roster-shift-dates';
import { shiftOccursOnDate } from '@/lib/roster-weekdays';
import type { RosterShift } from '@/types/roster';

export const MINUTES_PER_DAY = 24 * 60;

export function timeToMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) {
    return null;
  }
  const hour = Number.parseInt(match[1], 10);
  const minute = Number.parseInt(match[2], 10);
  if (hour > 23 || minute > 59) {
    return null;
  }
  return hour * 60 + minute;
}

export function minutesToTime(minutes: number) {
  const clamped = ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hour = Math.floor(clamped / 60);
  const minute = clamped % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Start and end in minutes from the shift day's midnight. End > 1440 means it runs into the next day. */
export function shiftSpan(shift: Pick<RosterShift, 'startTime' | 'endTime'>) {
  const start = timeToMinutes(shift.startTime);
  const endRaw = timeToMinutes(shift.endTime);
  if (start === null || endRaw === null) {
    return null;
  }
  const end = endRaw <= start ? endRaw + MINUTES_PER_DAY : endRaw;
  return { start, end, crossesMidnight: end > MINUTES_PER_DAY };
}

export function shiftDurationLabel(shift: Pick<RosterShift, 'startTime' | 'endTime'>) {
  const span = shiftSpan(shift);
  if (!span) {
    return '';
  }
  return formatDuration((span.end - span.start) * 60_000);
}

/**
 * Colour for a shift in the active theme.
 * Legacy default colours are mapped to the new sky palette; saved data is never changed.
 */
export function resolveShiftColor(
  shift: Pick<RosterShift, 'color' | 'kind'>,
  theme: Theme
): string {
  const stored = (shift.color ?? '').trim();
  const upper = stored.toUpperCase();
  const isLegacy =
    upper in LEGACY_COLOR_MAP ||
    SHIFT_KIND_PRESETS.some((preset) => preset.color.toUpperCase() === upper);

  if (isLegacy && shift.kind !== 'custom') {
    return theme.shift[SHIFT_KIND_COLOR_KEY[shift.kind]];
  }

  const swatch = stored ? swatchKeyForStoredColor(stored) : null;
  if (swatch) {
    return theme.shift[swatch];
  }

  if (!stored) {
    return theme.shift[SHIFT_KIND_COLOR_KEY[shift.kind]];
  }

  // A colour from outside both palettes (e.g. an imported backup): respect the user's choice.
  return stored;
}

const DEFAULT_EMOJIS = new Set(SHIFT_KIND_PRESETS.map((preset) => preset.emoji));

/** The emoji only when the user chose it; type defaults are no longer shown as icons. */
export function userChosenEmoji(shift: Pick<RosterShift, 'emoji'>): string | null {
  const emoji = shift.emoji?.trim();
  if (!emoji || DEFAULT_EMOJIS.has(emoji)) {
    return null;
  }
  return emoji;
}

export function shiftKindLabel(shift: Pick<RosterShift, 'kind'>) {
  return getShiftKindPreset(shift.kind).label;
}

export type DaySegment = {
  shift: RosterShift;
  /** Minutes from this day's midnight, clipped to 0–1440. */
  start: number;
  end: number;
  /** The shift began on the previous day. */
  fromPreviousDay: boolean;
  /** The shift carries on past midnight into the next day. */
  intoNextDay: boolean;
};

/** Every piece of every shift that falls on `dateKey`, including spill-over from the night before. */
export function daySegments(shifts: RosterShift[], dateKey: string): DaySegment[] {
  const previousKey = addDaysToDateKey(dateKey, -1);
  const segments: DaySegment[] = [];

  for (const shift of shifts) {
    const span = shiftSpan(shift);
    if (!span) {
      continue;
    }
    if (span.crossesMidnight && shiftOccursOnDate(shift, previousKey)) {
      segments.push({
        shift,
        start: 0,
        end: span.end - MINUTES_PER_DAY,
        fromPreviousDay: true,
        intoNextDay: false,
      });
    }
    if (shiftOccursOnDate(shift, dateKey)) {
      segments.push({
        shift,
        start: span.start,
        end: Math.min(span.end, MINUTES_PER_DAY),
        fromPreviousDay: false,
        intoNextDay: span.crossesMidnight,
      });
    }
  }

  return segments.sort((a, b) => a.start - b.start);
}

export type ShiftOccurrence = {
  shift: RosterShift;
  dateKey: string;
  startMs: number;
  endMs: number;
};

function occurrenceOn(shift: RosterShift, dateKey: string): ShiftOccurrence | null {
  const span = shiftSpan(shift);
  const day = parseDateKey(dateKey);
  if (!span || !day) {
    return null;
  }
  const midnight = day.getTime();
  // Use calendar arithmetic so DST days still land on the right wall-clock time.
  const startDate = new Date(day);
  startDate.setMinutes(span.start);
  const endDate = new Date(day);
  endDate.setMinutes(span.end);
  return {
    shift,
    dateKey,
    startMs: Math.max(startDate.getTime(), midnight),
    endMs: endDate.getTime(),
  };
}

/** The shift happening now, or else the next one to start, among enabled shifts. */
export function findCurrentOrNextShift(
  shifts: RosterShift[],
  now: Date,
  horizonDays = 400
): { occurrence: ShiftOccurrence; isNow: boolean } | null {
  const enabled = shifts.filter((shift) => shift.enabled);
  if (enabled.length === 0) {
    return null;
  }
  const nowMs = now.getTime();
  const todayKey = formatDateKey(now);
  let best: ShiftOccurrence | null = null;

  for (let offset = -1; offset <= horizonDays; offset += 1) {
    const dateKey = addDaysToDateKey(todayKey, offset);
    for (const shift of enabled) {
      if (!shiftOccursOnDate(shift, dateKey)) {
        continue;
      }
      const occurrence = occurrenceOn(shift, dateKey);
      if (!occurrence || occurrence.endMs <= nowMs) {
        continue;
      }
      if (occurrence.startMs <= nowMs) {
        return { occurrence, isNow: true };
      }
      if (!best || occurrence.startMs < best.startMs) {
        best = occurrence;
      }
    }
    if (best && offset >= 1) {
      // Occurrences on later days cannot start earlier than one already found.
      const nextDayStart = parseDateKey(addDaysToDateKey(todayKey, offset + 1))?.getTime() ?? 0;
      if (best.startMs < nextDayStart) {
        break;
      }
    }
  }

  return best ? { occurrence: best, isNow: false } : null;
}

/** "2 h 05 m", "45 m", "3 d 4 h". */
export function formatDuration(ms: number) {
  const totalMinutes = Math.max(0, Math.round(ms / 60_000));
  const days = Math.floor(totalMinutes / MINUTES_PER_DAY);
  const hours = Math.floor((totalMinutes % MINUTES_PER_DAY) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) {
    return hours > 0 ? `${days} d ${hours} h` : `${days} d`;
  }
  if (hours > 0) {
    return `${hours} h ${String(minutes).padStart(2, '0')} m`;
  }
  return `${minutes} m`;
}

/** "today", "tomorrow", or a short weekday + date. */
export function relativeDayLabel(dateKey: string, now: Date) {
  const todayKey = formatDateKey(now);
  if (dateKey === todayKey) {
    return 'Today';
  }
  if (dateKey === addDaysToDateKey(todayKey, 1)) {
    return 'Tomorrow';
  }
  if (dateKey === addDaysToDateKey(todayKey, -1)) {
    return 'Yesterday';
  }
  const date = parseDateKey(dateKey);
  return date
    ? date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
    : dateKey;
}

export function shortWeekday(dateKey: string) {
  const date = parseDateKey(dateKey);
  return date ? date.toLocaleDateString(undefined, { weekday: 'short' }) : '';
}

export function formatClockTime(ms: number) {
  const date = new Date(ms);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
