import { compareDateKeys } from '@/lib/roster-dates';
import { addDaysToDateKey, clampShiftDateRange } from '@/lib/roster-shift-dates';
import { createShiftId } from '@/lib/shift-id';
import { eachShiftOccurrenceDateKeys } from '@/lib/roster-weekdays';
import type { RosterShift } from '@/types/roster';

export function shiftTouchesDateRange(shift: RosterShift, startDateKey: string, endDateKey: string) {
  return eachShiftOccurrenceDateKeys(shift).some(
    (dateKey) =>
      compareDateKeys(dateKey, startDateKey) >= 0 && compareDateKeys(dateKey, endDateKey) <= 0
  );
}

export function removeShiftsTouchingDateRange(
  shifts: RosterShift[],
  startDateKey: string,
  endDateKey: string
) {
  return shifts.filter((shift) => !shiftTouchesDateRange(shift, startDateKey, endDateKey));
}

/**
 * Frees `startDateKey`–`endDateKey` for new shifts. A shift that only partly overlaps keeps its
 * days outside the range: the part before keeps the shift's id, the part after gets a new id.
 */
export function carveDateRangeFromShifts(
  shifts: RosterShift[],
  startDateKey: string,
  endDateKey: string,
  makeId: () => string = createShiftId
): RosterShift[] {
  const result: RosterShift[] = [];

  for (const shift of shifts) {
    if (!shiftTouchesDateRange(shift, startDateKey, endDateKey)) {
      result.push(shift);
      continue;
    }

    // Only the days the roster actually counts (62-day cap) can be kept.
    const effective = clampShiftDateRange(shift.date, shift.endDate);
    const pieces: RosterShift[] = [];

    if (compareDateKeys(effective.date, startDateKey) < 0) {
      pieces.push({ ...shift, date: effective.date, endDate: addDaysToDateKey(startDateKey, -1) });
    }
    if (compareDateKeys(effective.endDate, endDateKey) > 0) {
      pieces.push({ ...shift, date: addDaysToDateKey(endDateKey, 1), endDate: effective.endDate });
    }

    pieces
      .filter((piece) => eachShiftOccurrenceDateKeys(piece).length > 0)
      .forEach((piece, index) => {
        result.push(index === 0 ? piece : { ...piece, id: makeId() });
      });
  }

  return result;
}
