import React from "react";
import { Platform } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuthStore } from "../../src/stores/auth";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { useThemeController } from "../../src/theme/useThemeController";
import { useIsPro, useSubscriptionStore } from "../../src/stores/subscription";
import { PAYMENTS_ENABLED } from "../../src/config/features";

export default function TabsLayout() {
  const { t } = useTranslation();
  const theme = useThemeController();
  const insets = useSafeAreaInsets();
  const { session, guestMode, initialized } = useAuthStore();
  const isPro = useIsPro();
  const subChecked = useSubscriptionStore((s) => s.checked);

  if (!initialized) return null;
  if (isSupabaseConfigured && !session && !guestMode) {
    return <Redirect href="/(auth)/sign-in" />;
  }
  // Paid build: an account must have an active subscription to enter the app.
  // Guest mode stays free (local-only, no Premium features).
  if (PAYMENTS_ENABLED && session && !isPro) {
    if (!subChecked) return null; // still confirming with the server
    return <Redirect href="/paywall" />;
  }

  const dark = theme === "dark";

  // Keep the bar above the system navigation area on every device:
  // gesture nav, 3-button nav, and iOS home indicator all report
  // their required space through the bottom safe-area inset.
  const bottomInset = Math.max(insets.bottom, Platform.OS === "ios" ? 20 : 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#6366F1",
        tabBarInactiveTintColor: dark ? "#5C6684" : "#94A3B8",
        tabBarStyle: {
          position: "absolute",
          backgroundColor: dark ? "rgba(21,26,46,0.94)" : "rgba(255,255,255,0.94)",
          borderTopColor: dark ? "#232A45" : "#E8EAF2",
          height: 60 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("common.appName"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size - 2} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="timer"
        options={{
          title: t("timer.title"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="timer" size={size - 2} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="goals"
        options={{
          title: t("goals.title"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="flag" size={size - 2} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: t("stats.title"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart" size={size - 2} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: t("calendar.title"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar" size={size - 2} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
