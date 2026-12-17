import { Pressable, StyleSheet, View } from 'react-native';

import { FestivalIcon } from '@/components/holidays/festival-icon';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Icon, type IconName } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TimeBand } from '@/components/ui/time-band';
import {
  DURATION_STEP_MINUTES,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  PRESET_DURATIONS,
} from '@/constants/afk';
import { radius, space, touch } from '@/constants/tokens';
import { useAfkTimer } from '@/hooks/use-afk-timer';
import { useHolidays } from '@/hooks/use-holidays';
import { useNow } from '@/hooks/use-now';
import { useRosterShifts } from '@/hooks/use-roster-shifts';
import { useTheme } from '@/hooks/use-theme';
import { formatDateKey } from '@/lib/roster-dates';
import {
  daySegments,
  findCurrentOrNextShift,
  formatClockTime,
  resolveShiftColor,
} from '@/lib/shift-display';

const LEAD: Record<string, string> = {
  idle: 'Break length',
  running: 'Time left',
  paused: 'Paused',
  complete: 'Break over',
};

export default function BreakScreen() {
  const theme = useTheme();
  const timer = useAfkTimer();
  const holidayStore = useHolidays();
  const shifts = useRosterShifts();
  const now = useNow(timer.status === 'running' ? 1_000 : 30_000);

  const todayKey = formatDateKey(now);
  const todaysHolidays = (holidayStore.holidays ?? []).filter((holiday) => holiday.date === todayKey);
  const isRunning = timer.status === 'running';
  const isActive = isRunning || timer.status === 'paused';
  const durationMs = timer.durationMinutes * 60_000;
  const endsAt = isRunning ? now.getTime() + timer.remainingMs : null;

  // Today's shifts, with the break cut into them.
  const current = findCurrentOrNextShift(shifts, now);
  const onShift = current?.isNow ? current.occurrence : null;
  const segments = daySegments(shifts, todayKey)
    .filter((segment) => segment.shift.enabled)
    .map((segment, index) => ({
      key: `${segment.shift.id}-${index}`,
      start: segment.start,
      end: segment.end,
      color: resolveShiftColor(segment.shift, theme),
      fromPreviousDay: segment.fromPreviousDay,
      intoNextDay: segment.intoNextDay,
    }));
  const nowMinute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const breakStart = nowMinute - (isActive ? timer.elapsedMs / 60_000 : 0);
  const highlight = segments.length
    ? { start: breakStart, end: Math.min(breakStart + durationMs / 60_000, 24 * 60) }
    : null;

  const primary: { label: string; icon: IconName; onPress: () => void } = isRunning
    ? { label: 'Pause', icon: 'pause-outline', onPress: () => void timer.pause() }
    : timer.status === 'paused'
      ? { label: 'Resume', icon: 'play-outline', onPress: () => void timer.start() }
      : { label: 'Start', icon: 'play-outline', onPress: () => void timer.start() };

  const subline = isRunning
    ? `of ${timer.durationMinutes} min · ends ${endsAt ? formatClockTime(endsAt) : ''}`
    : timer.status === 'paused'
      ? `${timer.remainingSummary} left of ${timer.durationMinutes} min`
      : timer.status === 'complete'
        ? `${timer.durationMinutes} min break finished`
        : null;

  return (
    <Screen
      title="Break"
      loading={!timer.isReady}
      footer={
        <View style={styles.actions}>
          {timer.canReset ? (
            <Button label="Reset" variant="text" icon="refresh-outline" onPress={() => void timer.reset()} />
          ) : null}
          <Button
            label={primary.label}
            icon={primary.icon}
            size="large"
            onPress={primary.onPress}
            style={styles.primary}
          />
        </View>
      }>
      <View style={styles.clock}>
        <Text variant="secondary" weight="medium" tone="muted">
          {LEAD[timer.status]}
        </Text>
        <Text
          variant="hero"
          tabular
          accessibilityLabel={`${LEAD[timer.status]}: ${timer.remainingSummary}`}
          accessibilityRole="timer">
          {timer.countdownLabel}
        </Text>
        {subline ? <Text tone="muted">{subline}</Text> : null}

        <View
          accessibilityLabel={`${timer.progressPercent}% of the break used`}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: timer.progressPercent }}
          style={[styles.progressTrack, { backgroundColor: theme.color.track }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: theme.color.ink, width: `${Math.min(100, timer.progress * 100)}%` },
            ]}
          />
        </View>

        {isRunning ? (
          <Text variant="secondary" tone="muted" accessibilityLiveRegion="polite">
            Next reminder in {timer.nextReminderSummary}
          </Text>
        ) : null}
      </View>

      {segments.length ? (
        <View style={styles.block}>
          <View style={styles.rowBetween}>
            <Text variant="secondary" weight="semibold" tone="muted">
              Today
            </Text>
            {onShift ? (
              <Text variant="secondary" tone="muted" tabular>
                Shift ends {formatClockTime(onShift.endMs)}
              </Text>
            ) : null}
          </View>
          <TimeBand
            segments={segments}
            height={16}
            nowMinute={isActive ? null : nowMinute}
            highlight={highlight}
            showHours
            accessibilityLabel={
              onShift
                ? `Today's shift ends at ${formatClockTime(onShift.endMs)}. Break shown in dark.`
                : "Today's shifts, with the break shown in dark"
            }
          />
        </View>
      ) : null}

      {timer.canEditDuration ? (
        <View style={styles.block}>
          <View style={styles.stepper}>
            <StepButton
              icon="remove-outline"
              label={`${DURATION_STEP_MINUTES} minutes less`}
              disabled={timer.durationMinutes <= MIN_DURATION_MINUTES}
              onPress={() => timer.nudgeDuration(-DURATION_STEP_MINUTES)}
            />
            <Text variant="title" tabular align="center" style={styles.stepValue} accessibilityLiveRegion="polite">
              {timer.durationMinutes} min
            </Text>
            <StepButton
              icon="add-outline"
              label={`${DURATION_STEP_MINUTES} minutes more`}
              disabled={timer.durationMinutes >= MAX_DURATION_MINUTES}
              onPress={() => timer.nudgeDuration(DURATION_STEP_MINUTES)}
            />
          </View>
          <View accessibilityRole="radiogroup" style={styles.presets}>
            {PRESET_DURATIONS.map((minutes) => (
              <Chip
                key={minutes}
                grow
                tabular
                label={`${minutes} min`}
                selected={timer.durationMinutes === minutes}
                onPress={() => timer.setDurationMinutes(minutes)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {todaysHolidays.length ? (
        <View style={styles.holiday}>
          {todaysHolidays[0].icon ? <FestivalIcon icon={todaysHolidays[0].icon} size={24} /> : null}
          <Text tone="muted" style={styles.flex}>
            {todaysHolidays.map((holiday) => holiday.name).join(', ')} today
          </Text>
        </View>
      ) : null}

      {timer.permissionState === 'denied' ? (
        <ListGroup>
          <ListRow
            icon="notifications-off-outline"
            title="Notifications are off"
            subtitle="Reminders won't sound with the screen off. Tap to allow."
            onPress={() => void timer.requestNotificationPermission()}
          />
        </ListGroup>
      ) : timer.permissionState === 'unsupported' ? (
        <ListGroup>
          <ListRow
            icon="notifications-off-outline"
            title="Background reminders unavailable"
            subtitle="Expo Go can't schedule them. The installed app can."
          />
        </ListGroup>
      ) : timer.errorMessage ? (
        <Text variant="secondary" tone="danger" accessibilityRole="alert">
          {timer.errorMessage}
        </Text>
      ) : null}
    </Screen>
  );
}

function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.stepButton,
        { borderColor: theme.color.line },
        pressed && { backgroundColor: theme.color.pressed },
        disabled && styles.disabled,
      ]}>
      <Icon name={icon} color={theme.color.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  clock: {
    gap: space.xs,
    paddingTop: space.lg,
  },
  progressTrack: {
    borderRadius: radius.band,
    height: 8,
    marginTop: space.lg,
    overflow: 'hidden',
  },
  progressFill: {
    borderRadius: radius.band,
    height: '100%',
  },
  block: {
    gap: space.md,
  },
  rowBetween: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stepper: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.lg,
  },
  stepValue: {
    flex: 1,
  },
  stepButton: {
    alignItems: 'center',
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth * 2,
    height: 56,
    justifyContent: 'center',
    width: 72,
  },
  disabled: {
    opacity: 0.4,
  },
  presets: {
    flexDirection: 'row',
    gap: space.sm,
  },
  holiday: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    minHeight: touch.min,
  },
  actions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
  },
  primary: {
    flex: 1,
  },
});
