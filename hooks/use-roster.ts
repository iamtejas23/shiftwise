import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import type { ShiftTemplateId } from '@/constants/shift-templates';
import {
  buildRotatingAllTemplateShifts,
  buildShiftFromTemplate,
  getTemplateRangeEndDateKey,
} from '@/lib/generate-shift-template';
import { carveDateRangeFromShifts } from '@/lib/roster-shift-overlap';
import { clampShiftDateRange } from '@/lib/roster-shift-dates';
import { importRosterBackupText, type RosterBackupImportResult } from '@/lib/roster-backup';
import { createEmptyShift, loadRosterData, saveRosterData } from '@/lib/roster-storage';
import type { Weekday } from '@/types/roster';
import { syncRosterNotificationsAsync } from '@/lib/roster-notifications';
import type { RosterData, RosterShift } from '@/types/roster';

type SyncStatus = 'idle' | 'syncing' | 'unsupported' | 'denied' | 'ready' | 'error';
type SyncResult = 'scheduled' | 'unsupported' | 'denied' | 'failed';

export function useRoster() {
  const [data, setData] = useState<RosterData | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const applySyncResult = useCallback((result: SyncResult) => {
    if (result === 'unsupported') {
      setSyncStatus('unsupported');
      setSyncMessage(
        Platform.OS === 'web'
          ? 'Roster notifications are not available on web. Your roster is still saved locally.'
          : 'Shift reminders need a dev build or release APK on Android Expo Go. Your roster is still saved locally.'
      );
    } else if (result === 'denied') {
      setSyncStatus('denied');
      setSyncMessage('Turn on notifications in system settings to receive shift reminders.');
    } else if (result === 'failed') {
      setSyncStatus('error');
      setSyncMessage('Roster saved, but reminders could not be updated. Tap here to retry.');
    } else {
      setSyncStatus('ready');
      setSyncMessage(null);
    }
  }, []);

  // The latest roster, readable synchronously. Every change builds on this rather than on the
  // copy captured at the last render, so quick successive edits can't overwrite each other.
  const dataRef = useRef<RosterData | null>(null);
  // Saves run one after another, in the order the changes were made.
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  // One reminder sync at a time; changes made during a sync are coalesced into one more pass.
  const syncRef = useRef<{ running: boolean; pending: RosterData | null }>({
    running: false,
    pending: null,
  });

  const runSyncQueue = useCallback(async () => {
    const queue = syncRef.current;
    if (queue.running) {
      return;
    }
    queue.running = true;
    try {
      while (queue.pending) {
        const target = queue.pending;
        queue.pending = null;
        setSyncStatus('syncing');
        let result: SyncResult;
        try {
          result = await syncRosterNotificationsAsync(target.shifts, target.remindersEnabled);
        } catch {
          result = 'failed';
        }
        // A newer roster is waiting: its result is the one that matters.
        if (!queue.pending) {
          applySyncResult(result);
        }
      }
    } finally {
      queue.running = false;
    }
  }, [applySyncResult]);

  const queueSync = useCallback(
    (next: RosterData) => {
      syncRef.current.pending = next;
      void runSyncQueue();
    },
    [runSyncQueue]
  );

  /** Applies `update` to the latest roster, shows it at once, saves it, then resyncs reminders. */
  const commit = useCallback(
    async (update: (current: RosterData) => RosterData): Promise<RosterData | null> => {
      const current = dataRef.current;
      if (!current) {
        return null;
      }
      const next = update(current);
      dataRef.current = next;
      setData(next);

      const saved = saveChainRef.current
        .then(() => saveRosterData(next))
        .then(
          () => true,
          () => false
        );
      saveChainRef.current = saved.then(() => undefined);

      if (!(await saved)) {
        setSyncStatus('error');
        setSyncMessage('Could not save the roster on this device. Tap here to retry.');
        return next;
      }
      // Sync whatever is newest by now, which may include later edits.
      queueSync(dataRef.current ?? next);
      return next;
    },
    [queueSync]
  );

  useEffect(() => {
    let active = true;

    void (async () => {
      const loaded = await loadRosterData();
      if (!active || dataRef.current) {
        return;
      }
      dataRef.current = loaded;
      setData(loaded);
      queueSync(loaded);
    })();

    return () => {
      active = false;
    };
  }, [queueSync]);

  const updateShift = useCallback(
    async (shiftId: string, patch: Partial<RosterShift>) => {
      await commit((current) => ({
        ...current,
        shifts: current.shifts.map((shift) => {
          if (shift.id !== shiftId) {
            return shift;
          }
          const merged = { ...shift, ...patch };
          if (patch.date === undefined && patch.endDate === undefined) {
            return merged;
          }
          // Keep "Until" within the 62 days the roster can show and remind for.
          return { ...merged, ...clampShiftDateRange(merged.date, merged.endDate) };
        }),
      }));
    },
    [commit]
  );

  const addShift = useCallback(
    async (date: string): Promise<string | null> => {
      const current = dataRef.current;
      if (!current) {
        return null;
      }
      const shift = createEmptyShift(current.shifts.length, date);
      // Return at once so the editor opens without waiting for the save and resync.
      void commit((latest) => ({ ...latest, shifts: [...latest.shifts, shift] }));
      return shift.id;
    },
    [commit]
  );

  const removeShift = useCallback(
    async (shiftId: string) => {
      await commit((current) => ({
        ...current,
        shifts: current.shifts.filter((shift) => shift.id !== shiftId),
      }));
    },
    [commit]
  );

  const setRemindersEnabled = useCallback(
    async (enabled: boolean) => {
      await commit((current) => ({ ...current, remindersEnabled: enabled }));
    },
    [commit]
  );

  const resyncNotifications = useCallback(async () => {
    // Re-save as well: this is also the retry after a failed save.
    await commit((current) => current);
  }, [commit]);

  const applyShiftTemplate = useCallback(
    async (templateId: ShiftTemplateId, startDateKey: string, weekOffDays: Weekday[]) => {
      const shift = buildShiftFromTemplate({ startDateKey, templateId, weekOffDays });
      const endDateKey = getTemplateRangeEndDateKey(startDateKey);
      await commit((current) => ({
        ...current,
        shifts: [...carveDateRangeFromShifts(current.shifts, startDateKey, endDateKey), shift],
      }));
    },
    [commit]
  );

  const applyAllShiftTemplates = useCallback(
    async (startDateKey: string, weekOffDays: Weekday[]) => {
      const endDateKey = getTemplateRangeEndDateKey(startDateKey);
      const shifts = buildRotatingAllTemplateShifts(startDateKey, weekOffDays);
      await commit((current) => ({
        ...current,
        shifts: [...carveDateRangeFromShifts(current.shifts, startDateKey, endDateKey), ...shifts],
      }));
    },
    [commit]
  );

  const importRosterBackup = useCallback(
    async (raw: string): Promise<RosterBackupImportResult> => {
      const current = dataRef.current;
      if (!current) {
        return { ok: false, message: 'Roster is still loading. Try again in a moment.' };
      }

      const result = importRosterBackupText(current, raw);
      if (!result.ok) {
        return result;
      }

      await commit(() => result.next);
      return result;
    },
    [commit]
  );

  return {
    addShift,
    applyAllShiftTemplates,
    applyShiftTemplate,
    data,
    importRosterBackup,
    isReady: data !== null,
    removeShift,
    resyncNotifications,
    setRemindersEnabled,
    syncMessage,
    syncStatus,
    updateShift,
  };
}
