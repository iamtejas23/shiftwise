/// <reference types="node" />
/**
 * Roster logic tests. Run with `npm test` (uses Node's built-in runner, in India time).
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  createFullRosterBackup,
  createMonthRosterBackup,
  importRosterBackupText,
  serializeRosterBackup,
} from '@/lib/roster-backup';
import { addDaysToDateKey, clampShiftDateRange, eachDateKeyInRange } from '@/lib/roster-shift-dates';
import { buildMonthGrid, formatDateKey, parseDateKey, shiftDateTimeMs } from '@/lib/roster-dates';
import {
  buildRotatingAllTemplateShifts,
  buildShiftFromTemplate,
  getTemplateRangeEndDateKey,
} from '@/lib/generate-shift-template';
import { carveDateRangeFromShifts } from '@/lib/roster-shift-overlap';
import {
  createEmptyShift,
  loadRosterData,
  normalizeRosterFromPartial,
  normalizeTimeString,
  saveRosterData,
} from '@/lib/roster-storage';
import { daySegments, findCurrentOrNextShift, shiftSpan } from '@/lib/shift-display';
import { createShiftId } from '@/lib/shift-id';
import { eachShiftOccurrenceDateKeys, shiftOccursOnDate } from '@/lib/roster-weekdays';
import type { RosterData, RosterShift, Weekday } from '@/types/roster';

function shift(overrides: Partial<RosterShift>): RosterShift {
  return {
    id: overrides.id ?? createShiftId('test'),
    name: 'Test',
    date: '2026-12-14',
    endDate: '2026-12-14',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    startTime: '09:00',
    endTime: '17:00',
    kind: 'custom',
    emoji: '✨',
    notes: '',
    enabled: true,
    notifyAtStart: true,
    notifyMinutesBefore: 15,
    notifyAtEnd: true,
    color: '#8250B8',
    ...overrides,
  };
}

/** Local wall-clock time, built the way the app builds it. */
function at(dateKey: string, time: string) {
  const ms = shiftDateTimeMs(dateKey, time);
  assert.ok(ms !== null);
  return new Date(ms);
}

test('runs in India time', () => {
  // Every other date test relies on the +05:30 offset being active.
  assert.equal(new Date(2026, 11, 18).getTimezoneOffset(), -330);
});

describe('dates in India time (UTC+05:30)', () => {
  test('just after local midnight is still the new local day', () => {
    // 18 Dec 00:10 IST is 17 Dec 18:40 UTC: a UTC-based key would say the 17th.
    const justAfterMidnight = new Date(Date.UTC(2026, 11, 17, 18, 40));
    assert.equal(formatDateKey(justAfterMidnight), '2026-12-18');
  });

  test('date keys round-trip without shifting a day', () => {
    for (const key of ['2026-01-01', '2026-03-31', '2026-12-31', '2028-02-29']) {
      const parsed = parseDateKey(key);
      assert.ok(parsed);
      assert.equal(formatDateKey(parsed), key);
    }
    assert.equal(parseDateKey('2026-02-30'), null);
  });

  test('adding days crosses months and years', () => {
    assert.equal(addDaysToDateKey('2026-12-31', 1), '2027-01-01');
    assert.equal(addDaysToDateKey('2026-03-01', -1), '2026-02-28');
  });

  test('a 09:00 reminder fires at 09:00 IST (03:30 UTC)', () => {
    assert.equal(at('2026-12-18', '09:00').toISOString(), '2026-12-18T03:30:00.000Z');
  });

  test('month grid starts on the right weekday', () => {
    const cells = buildMonthGrid(2026, 11);
    // 1 Dec 2026 is a Tuesday, so two leading cells (Sun, Mon) from November.
    assert.equal(cells[0].dateKey, '2026-11-29');
    assert.equal(cells[2].dateKey, '2026-12-01');
    assert.equal(cells.length % 7, 0);
  });
});

describe('night shifts across midnight', () => {
  const night = shift({ date: '2026-12-17', endDate: '2026-12-17', startTime: '22:00', endTime: '06:00' });

  test('span runs into the next day', () => {
    assert.deepEqual(shiftSpan(night), { start: 1320, end: 1800, crossesMidnight: true });
  });

  test('draws on its own day and spills into the next', () => {
    assert.deepEqual(
      daySegments([night], '2026-12-17').map((s) => [s.start, s.end, s.intoNextDay, s.fromPreviousDay]),
      [[1320, 1440, true, false]]
    );
    assert.deepEqual(
      daySegments([night], '2026-12-18').map((s) => [s.start, s.end, s.intoNextDay, s.fromPreviousDay]),
      [[0, 360, false, true]]
    );
    assert.deepEqual(daySegments([night], '2026-12-19'), []);
  });

  test('counts as on shift at 02:00 the next morning, ending at 06:00', () => {
    const found = findCurrentOrNextShift([night], at('2026-12-18', '02:00'));
    assert.ok(found);
    assert.equal(found.isNow, true);
    assert.equal(found.occurrence.dateKey, '2026-12-17');
    assert.equal(found.occurrence.endMs, at('2026-12-18', '06:00').getTime());
  });

  test('is over at 06:00', () => {
    assert.equal(findCurrentOrNextShift([night], at('2026-12-18', '06:00')), null);
  });
});

describe('next shift stays current', () => {
  const morning = shift({ date: '2026-12-14', endDate: '2026-12-20', startTime: '06:00', endTime: '14:00' });

  test('before the shift it is next, during it is now, after it the next day is next', () => {
    const before = findCurrentOrNextShift([morning], at('2026-12-16', '05:00'));
    assert.equal(before?.isNow, false);
    assert.equal(before?.occurrence.dateKey, '2026-12-16');

    const during = findCurrentOrNextShift([morning], at('2026-12-16', '13:59'));
    assert.equal(during?.isNow, true);

    const after = findCurrentOrNextShift([morning], at('2026-12-16', '14:00'));
    assert.equal(after?.isNow, false);
    assert.equal(after?.occurrence.dateKey, '2026-12-17');
  });

  test('ignores turned-off shifts', () => {
    assert.equal(findCurrentOrNextShift([{ ...morning, enabled: false }], at('2026-12-16', '05:00')), null);
  });

  test('finds a shift more than 62 days ahead', () => {
    const later = shift({ date: '2027-04-01', endDate: '2027-04-01' });
    assert.equal(findCurrentOrNextShift([later], at('2026-12-18', '09:00'))?.occurrence.dateKey, '2027-04-01');
  });

  test('picks the earliest of several shifts on one day', () => {
    const late = shift({ date: '2026-12-18', endDate: '2026-12-18', startTime: '18:00', endTime: '22:00' });
    const early = shift({ date: '2026-12-18', endDate: '2026-12-18', startTime: '08:00', endTime: '12:00' });
    const found = findCurrentOrNextShift([late, early], at('2026-12-18', '07:00'));
    assert.equal(found?.occurrence.shift.id, early.id);
    assert.deepEqual(
      daySegments([late, early], '2026-12-18').map((s) => s.shift.id),
      [early.id, late.id]
    );
  });
});

describe('weekday and date-range repeats', () => {
  test('Mon–Fri over two weeks is ten days', () => {
    const weekdays = shift({ date: '2026-12-14', endDate: '2026-12-27', weekdays: [1, 2, 3, 4, 5] });
    const days = eachShiftOccurrenceDateKeys(weekdays);
    assert.equal(days.length, 10);
    assert.ok(!days.includes('2026-12-19')); // Saturday
    assert.ok(days.includes('2026-12-25')); // Friday
  });

  test('the fast day check matches the full list, including the 62-day cap', () => {
    const cases: RosterShift[] = [
      shift({ date: '2026-12-01', endDate: '2027-03-15', weekdays: [0, 3, 6] }),
      shift({ date: '2026-12-10', endDate: '2026-12-10', weekdays: [1] }),
      shift({ date: '2026-12-20', endDate: '2026-12-05' }),
      shift({ date: 'not-a-date', endDate: '2026-12-05' }),
    ];
    for (const item of cases) {
      const list = new Set(eachShiftOccurrenceDateKeys(item));
      for (const key of eachDateKeyInRange('2026-11-25', '2027-03-20', 200)) {
        assert.equal(shiftOccursOnDate(item, key), list.has(key), `${item.date}→${item.endDate} on ${key}`);
      }
    }
  });

  test('"Until" is clamped to 62 days', () => {
    assert.deepEqual(clampShiftDateRange('2026-12-01', '2027-06-01'), {
      date: '2026-12-01',
      endDate: '2027-01-31',
    });
    assert.deepEqual(clampShiftDateRange('2026-12-01', '2026-12-10'), {
      date: '2026-12-01',
      endDate: '2026-12-10',
    });
  });
});

describe('invalid times', () => {
  test('are padded or replaced, never kept as they are', () => {
    assert.equal(normalizeTimeString('9:00', '06:00'), '09:00');
    assert.equal(normalizeTimeString(' 22:30 ', '06:00'), '22:30');
    assert.equal(normalizeTimeString('24:00', '06:00'), '00:00');
    assert.equal(normalizeTimeString('25:70', '06:00'), '06:00');
    assert.equal(normalizeTimeString('noon', '06:00'), '06:00');
    assert.equal(normalizeTimeString(undefined, '06:00'), '06:00');
  });

  test('are cleaned when a saved roster loads', () => {
    const loaded = normalizeRosterFromPartial({
      shifts: [shift({ startTime: '9:00', endTime: '99:99' })],
    });
    assert.equal(loaded.shifts[0].startTime, '09:00');
    assert.match(loaded.shifts[0].endTime, /^\d{2}:\d{2}$/);
  });
});

describe('add, edit and delete', () => {
  test('new shifts get unique ids even in the same millisecond', () => {
    const ids = new Set(Array.from({ length: 500 }, () => createEmptyShift(0, '2026-12-18').id));
    assert.equal(ids.size, 500);
  });

  test('deleting every shift stays deleted after a restart', async () => {
    await saveRosterData({ remindersEnabled: true, shifts: [] });
    const loaded = await loadRosterData();
    assert.deepEqual(loaded.shifts, []);
  });

  test('a saved roster loads back unchanged', async () => {
    const data: RosterData = {
      remindersEnabled: false,
      shifts: [shift({ id: 'a', startTime: '22:00', endTime: '06:00', kind: 'night', emoji: '🦉' })],
    };
    await saveRosterData(data);
    assert.deepEqual(await loadRosterData(), data);
  });
});

describe('templates', () => {
  const start = '2026-12-21';
  const end = getTemplateRangeEndDateKey(start);

  test('keep the days of a long shift outside the two weeks', () => {
    const long = shift({ id: 'long', date: '2026-12-01', endDate: '2027-01-20' });
    const kept = carveDateRangeFromShifts([long], start, end, () => 'long-after');
    assert.deepEqual(
      kept.map((s) => [s.id, s.date, s.endDate]),
      [
        ['long', '2026-12-01', '2026-12-20'],
        ['long-after', '2027-01-04', '2027-01-20'],
      ]
    );
  });

  test('remove a shift that sits wholly inside the two weeks', () => {
    const inside = shift({ date: '2026-12-22', endDate: '2026-12-24' });
    assert.deepEqual(carveDateRangeFromShifts([inside], start, end), []);
  });

  test('leave shifts outside the range untouched', () => {
    const outside = shift({ date: '2026-11-01', endDate: '2026-11-30' });
    assert.deepEqual(carveDateRangeFromShifts([outside], start, end), [outside]);
  });

  test('applying the same template twice does not double the shifts', () => {
    const offs: Weekday[] = [0];
    let shifts: RosterShift[] = [];
    for (let i = 0; i < 2; i += 1) {
      const next = buildShiftFromTemplate({ startDateKey: start, templateId: 'night', weekOffDays: offs });
      shifts = [...carveDateRangeFromShifts(shifts, start, end), next];
    }
    assert.equal(shifts.length, 1);

    for (let i = 0; i < 2; i += 1) {
      const rotation = buildRotatingAllTemplateShifts(start, offs);
      shifts = [...carveDateRangeFromShifts(shifts, start, end), ...rotation];
    }
    assert.equal(shifts.length, 12); // 14 days minus 2 Sundays
    assert.equal(new Set(shifts.map((s) => s.id)).size, shifts.length);
  });
});

describe('backup and restore', () => {
  const december = shift({ id: 'dec', date: '2026-12-10', endDate: '2026-12-12' });
  const january = shift({ id: 'jan', date: '2027-01-05', endDate: '2027-01-06' });
  const data: RosterData = { remindersEnabled: true, shifts: [december, january] };

  test('a full backup restores exactly', () => {
    const text = serializeRosterBackup(createFullRosterBackup(data));
    const result = importRosterBackupText({ remindersEnabled: false, shifts: [] }, text);
    assert.ok(result.ok);
    assert.deepEqual(result.next, data);
  });

  test('a month backup replaces only that month', () => {
    const text = serializeRosterBackup(createMonthRosterBackup(data, 2026, 11));
    const changed: RosterData = {
      remindersEnabled: true,
      shifts: [{ ...december, startTime: '10:00' }, january],
    };
    const result = importRosterBackupText(changed, text);
    assert.ok(result.ok);
    assert.deepEqual(
      result.next.shifts.map((s) => [s.id, s.startTime]),
      [
        ['jan', '09:00'],
        ['dec', '09:00'],
      ]
    );
  });

  test('a backup with no shifts is refused instead of restoring the samples', () => {
    const text = serializeRosterBackup(createFullRosterBackup({ remindersEnabled: true, shifts: [] }));
    assert.equal(importRosterBackupText(data, text).ok, false);
  });

  test('pasted junk is refused', () => {
    assert.equal(importRosterBackupText(data, 'hello').ok, false);
  });
});
