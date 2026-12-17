import { useEffect, useRef, useState } from 'react';

import {
  addBreakStatusActionListener,
  hideBreakStatusAsync,
  loadBreakStatusEnabled,
  showBreakStatusAsync,
  subscribeBreakStatusEnabled,
} from '@/lib/break-status-notification';

type TimerSnapshot = {
  isReady: boolean;
  status: 'idle' | 'running' | 'paused' | 'complete';
  remainingMs: number;
  durationMinutes: number;
  pause: () => unknown;
  start: () => unknown;
  reset: () => unknown;
};

/** Lock-screen setting, shared live between tabs. */
export function useBreakStatusEnabled() {
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    let active = true;
    void loadBreakStatusEnabled().then((value) => {
      if (active) setEnabled(value);
    });
    const unsubscribe = subscribeBreakStatusEnabled(setEnabled);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  return enabled;
}

/**
 * Mirrors the break timer into the ongoing notification and wires its buttons back to the timer.
 * Only reads timer state and calls the timer's own pause/start/reset: timer logic is unchanged.
 */
export function useBreakStatusNotification(timer: TimerSnapshot) {
  const enabled = useBreakStatusEnabled();
  const active = timer.status === 'running' || timer.status === 'paused';
  // Update when the minute shown changes, not every second.
  const minuteShown = Math.ceil(timer.remainingMs / 60_000);

  const actionsRef = useRef(timer);
  useEffect(() => {
    actionsRef.current = timer;
  });

  useEffect(() => {
    if (!timer.isReady) {
      return;
    }
    if (enabled && active) {
      void showBreakStatusAsync(
        timer.status as 'running' | 'paused',
        timer.remainingMs,
        timer.durationMinutes
      ).catch(() => undefined);
    } else {
      void hideBreakStatusAsync();
    }
    // remainingMs is read through minuteShown on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, active, timer.isReady, timer.status, timer.durationMinutes, minuteShown]);

  useEffect(
    () =>
      addBreakStatusActionListener((action) => {
        const current = actionsRef.current;
        if (action === 'pause' && current.status === 'running') {
          void current.pause();
        } else if (action === 'resume' && current.status === 'paused') {
          void current.start();
        } else if (action === 'reset') {
          void current.reset();
        }
      }),
    []
  );
}
