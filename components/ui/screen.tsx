import type { ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { space } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';

type ScreenProps = {
  /** Plain screen title. Omit when the content itself leads (Roster). */
  title?: string;
  /** Element aligned to the title's trailing edge. */
  titleAction?: ReactNode;
  children: ReactNode;
  /** Pinned above the tab bar, outside the scroll (primary actions in thumb reach). */
  footer?: ReactNode;
  loading?: boolean;
  scroll?: boolean;
};

export function Screen({ title, titleAction, children, footer, loading, scroll = true }: ScreenProps) {
  const theme = useTheme();
  const bottomPad = footer ? space.lg : space.xxxl;

  const header = title ? (
    <View style={styles.titleRow}>
      <Text accessibilityRole="header" variant="title" style={styles.title}>
        {title}
      </Text>
      {titleAction}
    </View>
  ) : null;

  return (
    <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: theme.color.bg }]}>
      {loading ? (
        <View accessibilityLabel="Loading" style={styles.loading}>
          <ActivityIndicator color={theme.color.ink} />
        </View>
      ) : scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, { paddingBottom: bottomPad }]}>
          {header}
          {children}
        </View>
      )}
      {footer && !loading ? (
        <View style={styles.footer}>{footer}</View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  fill: {
    flex: 1,
  },
  loading: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    gap: space.xxl,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
  },
  titleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 48,
  },
  title: {
    flex: 1,
  },
  footer: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
    paddingTop: space.sm,
  },
});
