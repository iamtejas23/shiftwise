import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { REMINDER_STAGES } from '@/constants/afk';
import { space } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';
import {
  listEnglishVoicesAsync,
  loadVoicePreference,
  saveVoicePreference,
  speakReminder,
  stopReminderSpeech,
  type VoiceOption,
  type VoicePreference,
} from '@/lib/afk-speech';

const SAMPLE = REMINDER_STAGES[0].message;

/** Readable label for platform voice ids like "en-us-x-iom-local". */
function voiceLabel(voice: VoiceOption, index: number) {
  const region = (() => {
    try {
      const names = new Intl.DisplayNames(undefined, { type: 'region' });
      const code = voice.language.split(/[-_]/)[1]?.toUpperCase();
      return code ? names.of(code) ?? code : 'English';
    } catch {
      return voice.language;
    }
  })();
  const looksLikeId = /^[a-z]{2}[-_][a-z]{2}/i.test(voice.name);
  const title = looksLikeId ? `Voice ${index + 1}` : voice.name;
  const online = /network/i.test(voice.id) ? 'Online' : null;
  return {
    title,
    subtitle: [region, voice.enhanced ? 'High quality' : null, online].filter(Boolean).join(' · '),
  };
}

type VoiceSheetProps = { visible: boolean; onClose: () => void };

export function VoiceSheet({ visible, onClose }: VoiceSheetProps) {
  const theme = useTheme();
  const [voices, setVoices] = useState<VoiceOption[] | null>(null);
  const [preference, setPreference] = useState<VoicePreference>({ voiceId: null, style: 'robotic' });

  useEffect(() => {
    if (!visible) return;
    let active = true;
    void loadVoicePreference().then((saved) => active && setPreference(saved));
    void listEnglishVoicesAsync()
      .then((list) => active && setVoices(list))
      .catch(() => active && setVoices([]));
    return () => {
      active = false;
      void stopReminderSpeech();
    };
  }, [visible]);

  function choose(next: VoicePreference) {
    setPreference(next);
    void saveVoicePreference(next);
    void speakReminder(SAMPLE, next);
  }

  return (
    <Sheet visible={visible} title="Reminder voice" onClose={onClose}>
      <View style={styles.block}>
        <Text variant="secondary" weight="semibold" tone="muted" accessibilityRole="header">
          Style
        </Text>
        <View accessibilityRole="radiogroup" style={styles.row}>
          <Chip
            grow
            label="Robotic"
            selected={preference.style === 'robotic'}
            onPress={() => choose({ ...preference, style: 'robotic' })}
          />
          <Chip
            grow
            label="Natural"
            selected={preference.style === 'natural'}
            onPress={() => choose({ ...preference, style: 'natural' })}
          />
        </View>
      </View>

      <View style={styles.block}>
        <Text variant="secondary" weight="semibold" tone="muted" accessibilityRole="header">
          Voice
        </Text>
        <Text variant="secondary" tone="muted">
          Tap to hear it. Used while the app is open.
        </Text>
        {voices === null ? (
          <ActivityIndicator color={theme.color.ink} />
        ) : voices.length === 0 ? (
          <Text tone="muted">No English voices found on this phone.</Text>
        ) : (
          <ListGroup>
            <ListRow
              title="Automatic"
              subtitle="Best voice on this phone"
              onPress={() => choose({ ...preference, voiceId: null })}
              trailing={
                preference.voiceId === null ? (
                  <Icon name="checkmark-circle-outline" color={theme.color.ink} />
                ) : null
              }
              accessibilityLabel={`Automatic${preference.voiceId === null ? ', selected' : ''}`}
            />
            {voices.map((voice, index) => {
              const label = voiceLabel(voice, index);
              const selected = preference.voiceId === voice.id;
              return (
                <ListRow
                  key={voice.id}
                  title={label.title}
                  subtitle={label.subtitle}
                  onPress={() => choose({ ...preference, voiceId: voice.id })}
                  trailing={selected ? <Icon name="checkmark-circle-outline" color={theme.color.ink} /> : null}
                  accessibilityLabel={`${label.title}, ${label.subtitle}${selected ? ', selected' : ''}`}
                />
              );
            })}
          </ListGroup>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space.sm,
  },
  row: {
    flexDirection: 'row',
    gap: space.sm,
  },
});
