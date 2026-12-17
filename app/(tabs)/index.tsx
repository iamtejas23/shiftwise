import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { DayDial } from '@/components/break/day-dial';
import { FestivalIcon } from '@/components/holidays/festival-icon';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Icon, type IconName } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { ShiftIcon } from '@/components/ui/shift-icon';
import { Text } from '@/components/ui/text';
import {
  DURATION_STEP_MINUTES,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  PRESET_DURATIONS,
} from '@/constants/afk';
import { radius, space } from '@/constants/tokens';
import { useAfkTimer } from '@/hooks/use-afk-timer';
import { useBreakStatusNotification } from '@/hooks/use-break-status-notification';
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

const DIAL_MAX = 340;

function greetingFor(hour: number) {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function BreakScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const timer = useAfkTimer();
  useBreakStatusNotification(timer);
  const holidayStore = useHolidays();
  const shifts = useRosterShifts();
  const now = useNow(timer.status === 'running' ? 1_000 : 30_000);

  const todayKey = formatDateKey(now);
  const todaysHolidays = (holidayStore.holidays ?? []).filter((holiday) => holiday.date === todayKey);
  const isRunning = timer.status === 'running';
  const isActive = isRunning || timer.status === 'paused';
  const endsAt = isRunning ? now.getTime() + timer.remainingMs : null;
  const dialSize = Math.min(width - space.lg * 2, DIAL_MAX);

  // Today's shifts on the dial.
  const todaySegments = daySegments(shifts, todayKey).filter((segment) => segment.shift.enabled);
  const segments = todaySegments.map((segment, index) => ({
    key: `${segment.shift.id}-${index}`,
    start: segment.start,
    end: segment.end,
    color: resolveShiftColor(segment.shift, theme),
  }));
  const nowMinute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  // The break in ink: where it would land if started now, or where it actually is.
  const breakWindow =
    timer.status === 'complete'
      ? null
      : {
          start: nowMinute - (isActive ? timer.elapsedMs / 60_000 : 0),
          length: timer.durationMinutes,
        };

  // Today's line: on shift, the next shift today, or a day off.
  const found = findCurrentOrNextShift(shifts, now);
  const todayShift = found && (found.isNow || found.occurrence.dateKey === todayKey) ? found : null;
  const shiftLine = todayShift
    ? todayShift.isNow
      ? `On shift until ${formatClockTime(todayShift.occurrence.endMs)}${
          formatDateKey(new Date(todayShift.occurrence.endMs)) !== todayKey ? ' tomorrow' : ''
        }`
      : `Next: ${todayShift.occurrence.shift.startTime} – ${todayShift.occurrence.shift.endTime}`
    : todaySegments.length
      ? 'No more shifts today'
      : 'Day off';
  const shiftName = todayShift ? todayShift.occurrence.shift.name : null;

  const primary: { label: string; icon: IconName; onPress: () => void } = isRunning
    ? { label: 'Pause', icon: 'pause-outline', onPress: () => void timer.pause() }
    : timer.status === 'paused'
      ? { label: 'Resume', icon: 'play-outline', onPress: () => void timer.start() }
      : { label: 'Start', icon: 'play-outline', onPress: () => void timer.start() };

  const subline = isRunning
    ? `ends ${endsAt ? formatClockTime(endsAt) : ''}`
    : timer.status === 'paused'
      ? `of ${timer.durationMinutes} min`
      : timer.status === 'complete'
        ? `${timer.durationMinutes} min done`
        : null;

  const dialLabel = `Today from midnight to midnight. ${
    segments.length ? 'Shifts shown in colour. ' : 'No shifts today. '
  }${breakWindow ? 'The break is shown in dark.' : ''}`;

  return (
    <Screen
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
      <View style={styles.hero}>
        <View style={styles.today}>
          <Text variant="title" accessibilityRole="header">
            {greetingFor(now.getHours())}
          </Text>
          <View style={styles.line}>
            {todayShift ? (
              <ShiftIcon shift={todayShift.occurrence.shift} size={20} />
            ) : (
              <Icon name="cafe-outline" color={theme.color.inkMuted} size={20} />
            )}
            <Text tone="muted" tabular numberOfLines={1} style={styles.flex}>
              {shiftLine}
              {shiftName ? ` · ${shiftName}` : ''}
            </Text>
          </View>
          {todaysHolidays.length ? (
            <View style={styles.line}>
              {todaysHolidays[0].icon ? <FestivalIcon icon={todaysHolidays[0].icon} size={20} /> : null}
              <Text tone="muted" numberOfLines={1} style={styles.flex}>
                {todaysHolidays.map((holiday) => holiday.name).join(', ')}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.dialWrap}>
          <DayDial
            size={dialSize}
            segments={segments}
            nowMinute={nowMinute}
            breakWindow={breakWindow}
            accessibilityLabel={dialLabel}>
            <Text variant="secondary" weight="medium" tone="muted" align="center">
              {LEAD[timer.status]}
            </Text>
            <Text
              variant="hero"
              tabular
              align="center"
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLabel={`${LEAD[timer.status]}: ${timer.remainingSummary}`}
              accessibilityRole="timer">
              {timer.countdownLabel}
            </Text>
            {subline ? (
              <Text tone="muted" tabular align="center" numberOfLines={1}>
                {subline}
              </Text>
            ) : null}
          </DayDial>
        </View>

        {isRunning ? (
          <Text variant="secondary" tone="muted" align="center" accessibilityLiveRegion="polite">
            Next reminder in {timer.nextReminderSummary}
          </Text>
        ) : null}
      </View>

      {timer.canEditDuration ? (
        <View style={styles.block}>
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
          <View style={styles.stepper}>
            <StepButton
              icon="remove-outline"
              label={`${DURATION_STEP_MINUTES} minutes less`}
              disabled={timer.durationMinutes <= MIN_DURATION_MINUTES}
              onPress={() => timer.nudgeDuration(-DURATION_STEP_MINUTES)}
            />
            <Text variant="title" tabular align="center" style={styles.flex} accessibilityLiveRegion="polite">
              {timer.durationMinutes} min
            </Text>
            <StepButton
              icon="add-outline"
              label={`${DURATION_STEP_MINUTES} minutes more`}
              disabled={timer.durationMinutes >= MAX_DURATION_MINUTES}
              onPress={() => timer.nudgeDuration(DURATION_STEP_MINUTES)}
            />
          </View>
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
  hero: {
    gap: space.lg,
  },
  today: {
    gap: space.xs,
  },
  line: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    minHeight: 24,
  },
  dialWrap: {
    alignItems: 'center',
  },
  block: {
    gap: space.md,
  },
  stepper: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.lg,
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
  actions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
  },
  primary: {
    flex: 1,
  },
});
