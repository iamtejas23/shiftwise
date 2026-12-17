import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import { radius, space } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';
import { MINUTES_PER_DAY } from '@/lib/shift-display';

export type BandSegment = {
  key: string;
  /** Minutes from midnight, 0–1440. */
  start: number;
  end: number;
  color: string;
  /** Began the day before: square left edge. */
  fromPreviousDay?: boolean;
  /** Carries past midnight: square right edge. */
  intoNextDay?: boolean;
  /** Disabled shift: drawn as an outline instead of a fill. */
  muted?: boolean;
};

type TimeBandProps = {
  segments: BandSegment[];
  /** Band height in dp. 40 for the selected day, 12 for a summary, 4 for a calendar cell. */
  height?: number;
  /** Minute of the day to mark "now". */
  nowMinute?: number | null;
  /** A window drawn on top in ink, e.g. the running break. */
  highlight?: { start: number; end: number } | null;
  /** Hour labels under the band. */
  showHours?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

const HOUR_MARKS = [0, 6, 12, 18, 24];

function pct(minutes: number) {
  return `${(Math.max(0, Math.min(MINUTES_PER_DAY, minutes)) / MINUTES_PER_DAY) * 100}%` as const;
}

/** Assign overlapping segments to stacked lanes so every shift stays visible. */
function assignLanes(segments: BandSegment[]) {
  const sorted = [...segments].sort((a, b) => a.start - b.start);
  const laneEnds: number[] = [];
  const lanes = new Map<string, number>();
  for (const segment of sorted) {
    let lane = laneEnds.findIndex((end) => end <= segment.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(segment.end);
    } else {
      laneEnds[lane] = segment.end;
    }
    lanes.set(segment.key, lane);
  }
  return { lanes, count: Math.max(1, laneEnds.length) };
}

/**
 * The signature element: a 24-hour day with every shift at its true position and length.
 */
export function TimeBand({
  segments,
  height = 40,
  nowMinute,
  highlight,
  showHours,
  accessibilityLabel,
  style,
}: TimeBandProps) {
  const theme = useTheme();
  const { lanes, count } = assignLanes(segments);
  const laneHeight = height / count;
  const showGrid = height >= 24;
  const corner = Math.min(radius.band, laneHeight / 2);

  return (
    <View
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}
      style={style}>
      <View
        style={[
          styles.track,
          { backgroundColor: theme.color.track, borderRadius: corner, height },
        ]}>
        {showGrid
          ? [6, 12, 18].map((hour) => (
              <View
                key={hour}
                style={[
                  styles.gridLine,
                  { backgroundColor: theme.color.line, left: pct(hour * 60) },
                ]}
              />
            ))
          : null}

        {segments.map((segment) => {
          const lane = lanes.get(segment.key) ?? 0;
          const leftCorner = segment.fromPreviousDay ? 0 : corner;
          const rightCorner = segment.intoNextDay ? 0 : corner;
          return (
            <View
              key={segment.key}
              style={[
                styles.segment,
                {
                  left: pct(segment.start),
                  width: pct(Math.max(segment.end - segment.start, 8)),
                  top: lane * laneHeight,
                  height: laneHeight - (count > 1 ? 1 : 0),
                  borderTopLeftRadius: leftCorner,
                  borderBottomLeftRadius: leftCorner,
                  borderTopRightRadius: rightCorner,
                  borderBottomRightRadius: rightCorner,
                },
                segment.muted
                  ? { borderColor: segment.color, borderWidth: 1.5 }
                  : { backgroundColor: segment.color },
              ]}
            />
          );
        })}

        {highlight ? (
          <View
            style={[
              styles.segment,
              styles.highlight,
              {
                backgroundColor: theme.color.ink,
                borderColor: theme.color.bg,
                left: pct(highlight.start),
                width: pct(Math.max(highlight.end - highlight.start, 6)),
                height,
                borderRadius: corner,
              },
            ]}
          />
        ) : null}

        {nowMinute !== null && nowMinute !== undefined ? (
          <View
            style={[
              styles.now,
              {
                backgroundColor: theme.color.ink,
                borderColor: theme.color.bg,
                left: pct(nowMinute),
                height: height + 8,
              },
            ]}
          />
        ) : null}
      </View>

      {showHours ? (
        <View style={styles.hours}>
          {HOUR_MARKS.map((hour, index) => (
            <Text
              key={hour}
              variant="label"
              tone="muted"
              tabular
              style={[
                styles.hourLabel,
                { left: pct(hour * 60) },
                index === 0 && styles.hourFirst,
                index === HOUR_MARKS.length - 1 && styles.hourLast,
              ]}>
              {String(hour).padStart(2, '0')}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    overflow: 'visible',
    position: 'relative',
    width: '100%',
  },
  gridLine: {
    bottom: 0,
    position: 'absolute',
    top: 0,
    width: StyleSheet.hairlineWidth,
  },
  segment: {
    position: 'absolute',
  },
  highlight: {
    borderWidth: 2,
    top: 0,
  },
  now: {
    borderRadius: radius.band,
    borderWidth: 1,
    marginLeft: -2,
    position: 'absolute',
    top: -4,
    width: 4,
  },
  hours: {
    height: 16,
    marginTop: space.xs,
    position: 'relative',
  },
  hourLabel: {
    position: 'absolute',
    transform: [{ translateX: -16 }],
    width: 32,
    textAlign: 'center',
  },
  hourFirst: {
    transform: [{ translateX: 0 }],
    textAlign: 'left',
  },
  hourLast: {
    transform: [{ translateX: -32 }],
    textAlign: 'right',
  },
});
