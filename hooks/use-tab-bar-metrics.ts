import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Visible tab row (icons + labels), excluding system inset. */
export const TAB_BAR_CONTENT_HEIGHT = 64;

const TAB_BAR_TOP_PADDING = 8;

export const TAB_BAR_HIDDEN_STYLE = { display: 'none' } as const;

export function useTabBarMetrics() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  const height = TAB_BAR_CONTENT_HEIGHT + TAB_BAR_TOP_PADDING + bottomInset;

  const tabBarStyle = {
    paddingTop: TAB_BAR_TOP_PADDING,
    paddingBottom: bottomInset,
    height,
  };

  return {
    bottomInset,
    height,
    /** @deprecated kept for older callers; the tab bar is not overlaid, so screens need no extra padding. */
    scrollBottomPadding: 16,
    tabBarStyle,
  };
}
