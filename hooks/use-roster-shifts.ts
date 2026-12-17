import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { loadRosterData } from '@/lib/roster-storage';
import type { RosterShift } from '@/types/roster';

/**
 * Read-only roster snapshot, refreshed whenever the screen gains focus.
 * Unlike `useRoster`, it never saves or resyncs notifications.
 */
export function useRosterShifts() {
  const [shifts, setShifts] = useState<RosterShift[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadRosterData()
        .then((data) => {
          if (active) setShifts(data.shifts);
        })
        .catch(() => {
          if (active) setShifts([]);
        });
      return () => {
        active = false;
      };
    }, [])
  );

  return shifts;
}
