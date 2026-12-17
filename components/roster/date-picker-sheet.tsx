import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MonthCalendar } from '@/components/roster/month-calendar';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { formatDateKey, formatDayHeading, parseDateKey } from '@/lib/roster-dates';

type DatePickerSheetProps = {
  onClose: () => void;
  onConfirm: (dateKey: string) => void;
  title: string;
  value: string;
  visible: boolean;
};

function DatePickerBody({
  value,
  onClose,
  onConfirm,
  title,
}: Omit<DatePickerSheetProps, 'visible'>) {
  const parsed = parseDateKey(value) ?? new Date();
  const [draft, setDraft] = useState(value);
  const [viewYear, setViewYear] = useState(parsed.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed.getMonth());

  function select(dateKey: string) {
    setDraft(dateKey);
    const next = parseDateKey(dateKey);
    if (next) {
      setViewYear(next.getFullYear());
      setViewMonth(next.getMonth());
    }
  }

  function shiftMonth(delta: number) {
    const date = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(date.getFullYear());
    setViewMonth(date.getMonth());
  }

  return (
    <Sheet
      visible
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button label="Today" variant="text" onPress={() => select(formatDateKey(new Date()))} />
          <View style={styles.spacer} />
          <Button label="Use date" onPress={() => onConfirm(draft)} />
        </>
      }>
      <Text tone="muted" accessibilityLiveRegion="polite">
        {formatDayHeading(draft)}
      </Text>
      <MonthCalendar
        year={viewYear}
        month={viewMonth}
        selectedDateKey={draft}
        onSelectDate={select}
        onPrevMonth={() => shiftMonth(-1)}
        onNextMonth={() => shiftMonth(1)}
      />
    </Sheet>
  );
}

export function DatePickerSheet({ visible, value, ...rest }: DatePickerSheetProps) {
  if (!visible) {
    return null;
  }
  return <DatePickerBody key={value} value={value} {...rest} />;
}

const styles = StyleSheet.create({
  spacer: {
    flex: 1,
  },
});
