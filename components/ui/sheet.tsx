import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { motion, radius, space, touch } from '@/constants/tokens';
import { useTheme } from '@/hooks/use-theme';

type SheetProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Pinned below the scrolling content (e.g. Save / Done). */
  footer?: ReactNode;
  /** Leave false for sheets with unsaved input that must be closed deliberately. */
  dismissOnBackdrop?: boolean;
};

/** Bottom sheet. Android Back and the close button dismiss it. */
export function Sheet({
  visible,
  title,
  onClose,
  children,
  footer,
  dismissOnBackdrop = true,
}: SheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      animationType="none"
      navigationBarTranslucent
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        // Top padding keeps the sheet below the status bar; the sheet shrinks to fit and scrolls.
        style={[styles.root, { paddingTop: insets.top + space.xl }]}>
        <Animated.View
          entering={FadeIn.duration(motion.base).reduceMotion(ReduceMotion.System)}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.color.scrim }]}>
          <Pressable
            accessibilityLabel="Close"
            accessibilityRole="button"
            disabled={!dismissOnBackdrop}
            importantForAccessibility="no"
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        <Animated.View
          accessibilityViewIsModal
          entering={SlideInDown.duration(motion.slow).reduceMotion(ReduceMotion.System)}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.color.surface,
              paddingBottom: Math.max(insets.bottom, space.lg),
            },
          ]}>
          <View style={[styles.header, styles.fixed]}>
            <Text accessibilityRole="header" variant="title" style={styles.title}>
              {title}
            </Text>
            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              hitSlop={4}
              onPress={onClose}
              style={({ pressed }) => [
                styles.close,
                pressed && { backgroundColor: theme.color.pressed },
              ]}>
              <Icon name="close-outline" color={theme.color.ink} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>

          {footer ? (
            <View style={[styles.footer, styles.fixed, { borderTopColor: theme.color.line }]}>{footer}</View>
          ) : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    flexShrink: 1,
    overflow: 'hidden',
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  fixed: {
    flexShrink: 0,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    paddingLeft: space.xl,
    paddingRight: space.sm,
    paddingTop: space.md,
  },
  title: {
    flex: 1,
  },
  close: {
    alignItems: 'center',
    borderRadius: radius.control,
    height: touch.min,
    justifyContent: 'center',
    width: touch.min,
  },
  content: {
    gap: space.xl,
    paddingHorizontal: space.xl,
    paddingBottom: space.xl,
    paddingTop: space.md,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
  },
});
