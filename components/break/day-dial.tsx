import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useReducedMotion, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import type { BandSegment } from '@/components/ui/time-band';
import { radius } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';
import { MINUTES_PER_DAY } from '@/lib/shift-display';

/** 96 ticks of 15 minutes: the day band bent into a circle, midnight at the top. */
const TICKS = 96;
const TICK_MINUTES = MINUTES_PER_DAY / TICKS;
const TICK_WIDTH = 3;
const TICK_LENGTH = 14;
const BREAK_TICK_LENGTH = 22;
const NOW_DOT = 8;
const HOUR_LABELS = [
  { label: '00', minute: 0 },
  { label: '06', minute: 360 },
  { label: '12', minute: 720 },
  { label: '18', minute: 1080 },
];

type DayDialProps = {
  /** Diameter in dp. */
  size: number;
  /** Today's shifts, as for the time band. */
  segments: BandSegment[];
  /** Minute of the day, for the now marker. */
  nowMinute: number;
  /** The break, in minutes from today's midnight. May run past midnight. */
  breakWindow: { start: number; length: number } | null;
  accessibilityLabel: string;
  /** The countdown, centred inside the ring. */
  children: ReactNode;
};

/** One entrance: the ring turns into place. Nothing loops. */
function dialEntering() {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ rotate: '-30deg' }] },
    animations: {
      opacity: withTiming(1, { duration: 250 }),
      transform: [{ rotate: withTiming('0deg', { duration: 250, easing: Easing.out(Easing.cubic) }) }],
    },
  };
}

function inWindow(minute: number, window: { start: number; length: number } | null) {
  if (!window || window.length <= 0) {
    return false;
  }
  const offset = (((minute - window.start) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return offset < window.length;
}

export function DayDial({
  size,
  segments,
  nowMinute,
  breakWindow,
  accessibilityLabel,
  children,
}: DayDialProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const centre = size / 2;
  const outer = centre - NOW_DOT - 4;
  const labelRadius = outer - BREAK_TICK_LENGTH - 14;
  const inner = labelRadius - 14;

  const ticks = Array.from({ length: TICKS }, (_, index) => {
    const mid = index * TICK_MINUTES + TICK_MINUTES / 2;
    const isBreak = inWindow(mid, breakWindow) || inWindow(index * TICK_MINUTES, breakWindow);
    const shift = segments.find((segment) => mid >= segment.start && mid < segment.end);
    const length = isBreak ? BREAK_TICK_LENGTH : TICK_LENGTH;
    const color = isBreak ? theme.color.ink : shift ? shift.color : theme.color.line;
    return { index, length, color, wide: isBreak || !!shift };
  });

  const nowAngle = (nowMinute / MINUTES_PER_DAY) * 360;

  return (
    <View style={{ height: size, width: size }}>
      <Animated.View
        accessible
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="image"
        entering={reduceMotion ? undefined : dialEntering}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}>
        {ticks.map((tick) => (
          <View
            key={tick.index}
            style={[
              styles.tick,
              {
                backgroundColor: tick.color,
                height: tick.length,
                left: centre - (tick.wide ? TICK_WIDTH + 1 : TICK_WIDTH) / 2,
                top: centre - tick.length / 2,
                width: tick.wide ? TICK_WIDTH + 1 : TICK_WIDTH,
                transform: [
                  { rotate: `${(tick.index + 0.5) * (360 / TICKS)}deg` },
                  { translateY: -(outer - tick.length / 2) },
                ],
              },
            ]}
          />
        ))}

        <View
          style={[
            styles.now,
            {
              backgroundColor: theme.color.ink,
              left: centre - NOW_DOT / 2,
              top: centre - NOW_DOT / 2,
              transform: [{ rotate: `${nowAngle}deg` }, { translateY: -(outer + 2 + NOW_DOT / 2) }],
            },
          ]}
        />

        {HOUR_LABELS.map(({ label, minute }) => {
          const angle = (minute / MINUTES_PER_DAY) * Math.PI * 2;
          return (
            <Text
              key={label}
              variant="label"
              tone="muted"
              tabular
              align="center"
              allowFontScaling={false}
              style={[
                styles.hour,
                {
                  left: centre + labelRadius * Math.sin(angle) - 14,
                  top: centre - labelRadius * Math.cos(angle) - 8,
                },
              ]}>
              {label}
            </Text>
          );
        })}
      </Animated.View>

      <View
        style={[
          styles.centre,
          { left: centre - inner, top: centre - inner, height: inner * 2, width: inner * 2 },
        ]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tick: {
    borderRadius: radius.band,
    position: 'absolute',
  },
  now: {
    borderRadius: radius.band,
    height: NOW_DOT,
    position: 'absolute',
    width: NOW_DOT,
  },
  hour: {
    lineHeight: 16,
    position: 'absolute',
    width: 28,
  },
  centre: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
  },
});
