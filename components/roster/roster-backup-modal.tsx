import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { fontFamilies, radius, space, typeScale } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';
import { readClipboardText } from '@/lib/roster-backup-share';

type RosterBackupModalProps = {
  /** One line on what this restore replaces. */
  hint?: string;
  onClose: () => void;
  onImport: (text: string) => boolean | string | Promise<boolean | string>;
  title: string;
  visible: boolean;
};

/** Paste a backup and restore it. Kept under its old name; it is now a sheet. */
export function RosterBackupModal({ hint, onClose, onImport, title, visible }: RosterBackupModalProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [restoring, setRestoring] = useState(false);

  function close() {
    setDraft('');
    setMessage(null);
    onClose();
  }

  async function paste() {
    try {
      const text = await readClipboardText();
      if (!text.trim()) {
        setMessage({ text: 'The clipboard is empty. Copy a backup first.', error: true });
        return;
      }
      setDraft(text);
      setMessage(null);
    } catch {
      setMessage({ text: 'Could not read the clipboard. Paste into the box instead.', error: true });
    }
  }

  async function restore() {
    if (!draft.trim()) {
      setMessage({ text: 'Paste a backup first.', error: true });
      return;
    }
    setRestoring(true);
    try {
      const result = await onImport(draft);
      if (result === true) {
        setDraft('');
        setMessage(null);
      } else if (typeof result === 'string') {
        setMessage({ text: result, error: true });
      }
    } finally {
      setRestoring(false);
    }
  }

  return (
    <Sheet
      visible={visible}
      title={title}
      onClose={close}
      dismissOnBackdrop={!draft}
      footer={
        <>
          <Button label="Paste" variant="secondary" icon="clipboard-outline" onPress={() => void paste()} />
          <View style={styles.spacer} />
          <Button label="Restore" loading={restoring} onPress={() => void restore()} />
        </>
      }>
      {hint ? <Text tone="muted">{hint}</Text> : null}
      <View style={styles.field}>
        <Text nativeID="backup-input-label" variant="secondary" weight="semibold" tone="muted">
          Backup text
        </Text>
        <TextInput
          accessibilityLabel="Backup text"
          accessibilityLabelledBy="backup-input-label"
          autoCapitalize="none"
          autoCorrect={false}
          multiline
          onChangeText={(text) => {
            setDraft(text);
            setMessage(null);
          }}
          placeholder="Paste your backup here"
          placeholderTextColor={theme.color.inkMuted}
          selectionColor={theme.color.ink}
          style={[
            styles.input,
            {
              backgroundColor: theme.color.track,
              color: theme.color.ink,
              borderColor: message?.error ? theme.color.danger : 'transparent',
            },
          ]}
          textAlignVertical="top"
          value={draft}
        />
        {message ? (
          <Text
            accessibilityLiveRegion="polite"
            accessibilityRole={message.error ? 'alert' : undefined}
            variant="secondary"
            tone={message.error ? 'danger' : 'muted'}>
            {message.text}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  spacer: {
    flex: 1,
  },
  field: {
    gap: space.sm,
  },
  input: {
    ...typeScale.secondary,
    borderRadius: radius.control,
    borderWidth: 1.5,
    fontFamily: fontFamilies.regular,
    minHeight: 160,
    padding: space.md,
  },
});
