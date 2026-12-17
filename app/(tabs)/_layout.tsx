import { Tabs } from 'expo-router';
import { StyleSheet, View, type ColorValue } from 'react-native';

import { HapticTab } from '@/components/haptic-tab';
import { Icon, type IconName } from '@/components/ui/icon';
import { fontFamilies, radius, typeScale } from '@/constants/tokens';
import { useTabBarMetrics } from '@/hooks/use-tab-bar-metrics';
import { useTheme } from '@/hooks/use-theme';

function TabIcon({ name, color, focused }: { name: IconName; color: ColorValue; focused: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.indicator, focused && { backgroundColor: theme.color.track }]}>
      <Icon name={name} color={color} />
    </View>
  );
}

export default function TabLayout() {
  const theme = useTheme();
  const { tabBarStyle } = useTabBarMetrics();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.color.ink,
        tabBarInactiveTintColor: theme.color.inkMuted,
        tabBarButton: HapticTab,
        tabBarStyle: [
          tabBarStyle,
          {
            backgroundColor: theme.color.bg,
            borderTopColor: theme.color.line,
            borderTopWidth: StyleSheet.hairlineWidth,
            elevation: 0,
          },
        ],
        tabBarLabelStyle: styles.tabLabel,
        tabBarAllowFontScaling: false,
        sceneStyle: { backgroundColor: theme.color.bg },
      }}>
      <Tabs.Screen
        name="roster"
        options={{
          title: 'Roster',
          tabBarAccessibilityLabel: 'Roster',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="calendar-clear-outline" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'Break',
          tabBarAccessibilityLabel: 'Break',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="hourglass-outline" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="holidays"
        options={{
          title: 'Holidays',
          tabBarAccessibilityLabel: 'Holidays',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="sunny-outline" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarAccessibilityLabel: 'Settings',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="settings-outline" color={color} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabLabel: {
    ...typeScale.label,
    fontFamily: fontFamilies.medium,
    marginTop: 4,
  },
  indicator: {
    alignItems: 'center',
    borderRadius: radius.control,
    height: 32,
    justifyContent: 'center',
    width: 56,
  },
});
