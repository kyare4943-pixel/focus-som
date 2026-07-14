import React from "react";
import { RefreshControl, ScrollView, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface ScreenProps {
  children: React.ReactNode;
  /** scrollable content (default true) */
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** extra bottom padding for floating tab bar */
  padded?: boolean;
  style?: ViewStyle;
}

export function Screen({
  children,
  scroll = true,
  refreshing = false,
  onRefresh,
  padded = true,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const paddingTop = insets.top + 8;

  if (!scroll) {
    return (
      <View
        className="flex-1 bg-canvas-light dark:bg-canvas-dark"
        style={{ paddingTop }}
      >
        {children}
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas-light dark:bg-canvas-dark">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingTop,
          // Tab bar is 60 + bottom inset tall; keep content clear of it on
          // every device (gesture nav, 3-button nav, iOS home indicator).
          paddingBottom: (padded ? 84 : 24) + insets.bottom,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#6366F1"
              colors={["#6366F1"]}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </View>
  );
}
